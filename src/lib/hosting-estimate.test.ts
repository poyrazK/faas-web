import { describe, expect, it } from 'vitest';
import { presets, estimateHosting, encodeWorkload, decodeWorkload } from './hosting-estimate';

describe('hosting estimates', () => {
  it('reproduces both published examples and the Free cutoff', () => {
    const api = presets.API;
    expect(estimateHosting(api)?.usage.toFixed(2)).toBe('3.76');
    expect(estimateHosting(api)?.total).toBe(0);
    const busy = estimateHosting({ ...api, daily: '6000' });
    expect(busy?.usage.toFixed(2)).toBe('22.56');
    expect(busy?.plan.name).toBe('Hobby');
    expect(estimateHosting({ ...api, daily: '0' })?.usage).toBe(0);
    expect(estimateHosting({ ...api, postgres: true })?.plan.name).toBe('Hobby');
    expect(estimateHosting({ ...api, memory: 1024 })?.plan.name).toBe('Pro');
  });
  it('charges the metered memory and honors included hours and paid overage', () => {
    const bot = presets['Always-on bot'];
    expect(estimateHosting(bot)?.usage).toBe(185.625);
    expect(estimateHosting(bot)?.total).toBe(10);
    expect(estimateHosting({ ...bot, memory: 512 })?.total).toBeCloseTo(18.28125);
    expect(estimateHosting({ ...presets.API, daily: '1000000' })?.hours).toBe(720);
  });
  it('round trips only supported settings in shared URLs', () => {
    for (const input of [
      ...Object.values(presets),
      { ...presets.API, postgres: true, memory: 512 },
    ]) {
      const shared = decodeWorkload(encodeWorkload(input))!;
      expect(estimateHosting(shared)).toEqual(estimateHosting(input));
    }
    for (const invalid of [
      '',
      'http-1-NaN-256-app',
      'http-1-1-9999-app',
      'worker-0-0-256-app-extra',
      'http-1-0-256-app',
      'http-1.5-1-256-app',
      'http-1000001-2-512-app',
      'http-1-31-256-pg',
      'http-1-1-256-xyz',
    ]) {
      expect(decodeWorkload(invalid)).toBeNull();
    }
  });
});
