import type { components } from '@/lib/api/schema';
import type { Runtime } from '@/lib/mock-data';

type TemplateDeploy = components['schemas']['TemplateDeploy'];

// Every Runtime, so a runtime added to the type must be added here too.
const RUNTIMES: Record<Runtime, true> = {
  node22: true,
  node24: true,
  python312: true,
  python313: true,
  go124: true,
  'go124-alpine': true,
};

/** A function runtime the console can create an app with. */
export function isRuntime(value: string | undefined): value is Runtime {
  return value !== undefined && Object.hasOwn(RUNTIMES, value);
}

/**
 * A starter's deploy hint when the console can act on it
 * (ADR-20261206162856): an app, or a function in a runtime the console knows.
 * A function runtime it does not know keeps the CLI step, since the app would
 * be created with another runtime than the one deployed. The catalog and the
 * new-app wizard both ask this, so neither promises a deploy the other skips.
 */
export function oneClickDeploy(deploy: TemplateDeploy | undefined): TemplateDeploy | undefined {
  return deploy && (deploy.type === 'app' || isRuntime(deploy.runtime)) ? deploy : undefined;
}
