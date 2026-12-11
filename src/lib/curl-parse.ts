/**
 * Parses a curl command into a request the code generators in
 * `curl-generate.ts` can turn into fetch, Python or Go. Runs in the browser;
 * nothing is sent anywhere. Covers the options people paste from API docs and
 * from a browser's "Copy as cURL (bash)", not all of curl.
 */

export type FormField =
  | { name: string; kind: 'value'; value: string; type?: string; filename?: string }
  /** A file part. `filename: ''` is `-F name=<file`: the file's text as a plain field. */
  | { name: string; kind: 'file'; path: string; type?: string; filename?: string };

export type CurlBody =
  | { kind: 'raw'; text: string }
  /** Data curl reads from a file (`-d @file`, `--data-binary @file`). */
  | { kind: 'file'; path: string }
  | { kind: 'multipart'; fields: FormField[] };

export interface CurlRequest {
  method: string;
  url: string;
  /** Headers in the order given, with their original spelling. */
  headers: [string, string][];
  body?: CurlBody;
  /** The Content-Type curl adds itself for `-d`, when no header sets one. */
  implicitContentType?: string;
  basicAuth?: { user: string; password: string };
  insecure: boolean;
  followRedirects: boolean;
  timeoutSeconds?: number;
  /** Things the conversion dropped or guessed, for the reader. */
  warnings: string[];
}

export type ParseResult = { ok: true; request: CurlRequest } | { ok: false; error: string };

/* --------------------------------------------------------------- tokenizer */

const OPERATORS = new Set(['|', '||', '&&', ';', '>', '>>', '<', '2>', '2>&1', '&']);

function ansiC(body: string): string {
  return body.replace(
    /\\(x[0-9a-fA-F]{1,2}|u[0-9a-fA-F]{1,4}|U[0-9a-fA-F]{1,8}|[0-7]{1,3}|.)/g,
    (_, esc: string) => {
      const simple: Record<string, string> = {
        n: '\n',
        t: '\t',
        r: '\r',
        a: '\x07',
        b: '\b',
        e: '\x1b',
        E: '\x1b',
        f: '\f',
        v: '\v',
        '\\': '\\',
        "'": "'",
        '"': '"',
        '?': '?',
      };
      if (esc in simple) return simple[esc];
      if (/^x/.test(esc)) return String.fromCharCode(parseInt(esc.slice(1), 16));
      if (/^[uU]/.test(esc)) return String.fromCodePoint(parseInt(esc.slice(1), 16));
      if (/^[0-7]+$/.test(esc)) return String.fromCharCode(parseInt(esc, 8));
      return `\\${esc}`;
    }
  );
}

/**
 * Splits a command line the way bash would, for the quoting people use:
 * single and double quotes, `$'…'`, backslashes and line continuations.
 * Stops at the first unquoted pipe, `;`, `&&` or redirect.
 */
export function shellSplit(input: string): { words: string[]; rest: boolean } | { error: string } {
  const words: string[] = [];
  let word = '';
  let inWord = false;
  let i = 0;
  const text = input.replace(/\\\r?\n/g, ' ');
  while (i < text.length) {
    const char = text[i];
    if (/\s/.test(char)) {
      if (inWord) words.push(word);
      word = '';
      inWord = false;
      i++;
      continue;
    }
    if (!inWord) {
      const op = /^(2>&1|\|\||&&|>>|2>|[|;&<>])/.exec(text.slice(i));
      if (op && OPERATORS.has(op[1])) return { words, rest: true };
      if (char === '#') {
        while (i < text.length && text[i] !== '\n') i++;
        continue;
      }
    }
    inWord = true;
    if (char === "'") {
      const end = text.indexOf("'", i + 1);
      if (end < 0) return { error: 'A single quote is never closed.' };
      word += text.slice(i + 1, end);
      i = end + 1;
    } else if (char === '$' && text[i + 1] === "'") {
      let j = i + 2;
      while (j < text.length && text[j] !== "'") j += text[j] === '\\' ? 2 : 1;
      if (j >= text.length) return { error: "A $'…' string is never closed." };
      word += ansiC(text.slice(i + 2, j));
      i = j + 1;
    } else if (char === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') {
        if (text[j] === '\\' && j + 1 < text.length && '$`"\\'.includes(text[j + 1])) {
          word += text[j + 1];
          j += 2;
        } else {
          word += text[j];
          j++;
        }
      }
      if (j >= text.length) return { error: 'A double quote is never closed.' };
      i = j + 1;
    } else if (char === '\\') {
      word += text[i + 1] ?? '';
      i += 2;
    } else {
      word += char;
      i++;
    }
  }
  if (inWord) words.push(word);
  return { words, rest: false };
}

/* ------------------------------------------------------------------ options */

/** Long options that take an argument, by canonical name. */
const LONG_WITH_ARG = new Set([
  'request',
  'header',
  'data',
  'data-raw',
  'data-binary',
  'data-ascii',
  'data-urlencode',
  'json',
  'form',
  'form-string',
  'user',
  'cookie',
  'user-agent',
  'referer',
  'url',
  'max-time',
  'connect-timeout',
  'oauth2-bearer',
  'proxy',
  'proxy-user',
  'output',
  'write-out',
  'upload-file',
  'range',
  'cookie-jar',
  'cert',
  'key',
  'cacert',
  'capath',
  'resolve',
  'connect-to',
  'retry',
  'retry-delay',
  'retry-max-time',
  'limit-rate',
  'aws-sigv4',
  'config',
  'unix-socket',
  'abstract-unix-socket',
  'interface',
  'dns-servers',
  'max-redirs',
  'trace',
  'trace-ascii',
  'dump-header',
  'stderr',
  'variable',
  'url-query',
  'expect100-timeout',
  'keepalive-time',
  'local-port',
  'max-filesize',
  'speed-limit',
  'speed-time',
  'cert-type',
  'key-type',
  'pass',
  'ciphers',
  'tls-max',
  'socks5',
  'socks5-hostname',
  'preproxy',
  'noproxy',
  'happy-eyeballs-timeout-ms',
  'header-file',
]);

/** Short options that take an argument, mapped to their long names. */
const SHORT_WITH_ARG: Record<string, string> = {
  X: 'request',
  H: 'header',
  d: 'data',
  F: 'form',
  u: 'user',
  b: 'cookie',
  A: 'user-agent',
  e: 'referer',
  m: 'max-time',
  x: 'proxy',
  U: 'proxy-user',
  o: 'output',
  w: 'write-out',
  T: 'upload-file',
  r: 'range',
  c: 'cookie-jar',
  E: 'cert',
  K: 'config',
  C: 'continue-at',
  Y: 'speed-limit',
  y: 'speed-time',
  z: 'time-cond',
  Q: 'quote',
  D: 'dump-header',
};

const SHORT_FLAGS: Record<string, string> = {
  G: 'get',
  I: 'head',
  L: 'location',
  k: 'insecure',
  s: 'silent',
  S: 'show-error',
  v: 'verbose',
  i: 'include',
  f: 'fail',
  N: 'no-buffer',
  O: 'remote-name',
  J: 'remote-header-name',
  g: 'globoff',
  Z: 'parallel',
  '0': 'http1.0',
  '1': 'tlsv1',
  '2': 'sslv2',
  '3': 'sslv3',
  '4': 'ipv4',
  '6': 'ipv6',
  n: 'netrc',
  q: 'disable',
  R: 'remote-time',
  '#': 'progress-bar',
  l: 'list-only',
  a: 'append',
  B: 'use-ascii',
  j: 'junk-session-cookies',
  M: 'manual',
  p: 'proxytunnel',
  V: 'version',
  h: 'help',
};

/** Options that change nothing in the generated code. */
const NO_EFFECT = new Set([
  'silent',
  'show-error',
  'verbose',
  'include',
  'compressed',
  'progress-bar',
  'no-progress-meter',
  'no-buffer',
  'globoff',
  'http1.1',
  'http2',
  'http2-prior-knowledge',
  'http3',
  'tlsv1.2',
  'tlsv1.3',
  'ipv4',
  'ipv6',
  'path-as-is',
  'raw',
  'fail',
  'fail-with-body',
  'location-trusted',
  'output',
  'write-out',
  'max-redirs',
  'retry',
  'retry-delay',
  'retry-max-time',
  'connect-timeout',
  'stderr',
  'dump-header',
  'trace',
  'trace-ascii',
  'remote-name',
  'remote-name-all',
  'remote-header-name',
  'create-dirs',
  'basic',
  'no-keepalive',
  'tcp-nodelay',
  'keepalive-time',
  'expect100-timeout',
]);

const ALIASES: Record<string, string> = { 'data-ascii': 'data' };

/** curl's own percent-encoding: everything but letters, digits and -._~. */
/** Encodes text the way `--data-urlencode` does: a space becomes `+`. */
export function curlEscape(text: string): string {
  return Array.from(new TextEncoder().encode(text), (byte) => {
    const char = String.fromCharCode(byte);
    if (char === ' ') return '+';
    return /[A-Za-z0-9\-._~]/.test(char)
      ? char
      : `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
  }).join('');
}

function urlencodeArg(arg: string): string | null {
  const at = arg.indexOf('@');
  const eq = arg.indexOf('=');
  if (eq === 0) return curlEscape(arg.slice(1));
  if (eq > 0 && (at < 0 || eq < at)) return `${arg.slice(0, eq)}=${curlEscape(arg.slice(eq + 1))}`;
  if (at >= 0) return null;
  return curlEscape(arg);
}

/** Reads one `-F` word: "quoted" (with \" and \\ escapes) or up to the next `;`. */
function formWord(text: string, start: number): { word: string; end: number } {
  let i = start;
  if (text[i] !== '"') {
    while (i < text.length && text[i] !== ';') i++;
    return { word: text.slice(start, i), end: i };
  }
  let word = '';
  for (i++; i < text.length && text[i] !== '"'; i++) {
    if (text[i] === '\\' && (text[i + 1] === '"' || text[i + 1] === '\\')) i++;
    word += text[i];
  }
  while (i < text.length && text[i] !== ';') i++;
  return { word, end: i };
}

/**
 * Parses a `-F` argument the way curl does: `name=value`, `name=@file` or
 * `name=<file`, then `;type=` and `;filename=`. curl cuts an unquoted value at
 * the first `;` and drops parts it doesn't know, so this does too and says so.
 */
function formField(arg: string, literal: boolean, warnings: string[]): FormField | undefined {
  const eq = arg.indexOf('=');
  if (eq <= 0) {
    warnings.push(`-F needs name=value; got ${JSON.stringify(arg)}.`);
    return undefined;
  }
  const name = arg.slice(0, eq);
  if (literal) return { name, kind: 'value', value: arg.slice(eq + 1) };
  const prefix = arg[eq + 1] === '@' || arg[eq + 1] === '<' ? arg[eq + 1] : '';
  const { word, end: wordEnd } = formWord(arg, eq + 1 + prefix.length);
  let end = wordEnd;
  const params: Record<string, string> = {};
  while (end < arg.length) {
    let i = end + 1;
    while (arg[i] === ' ' || arg[i] === '\t') i++;
    const key = /^(type|filename|headers|encoder)=/i.exec(arg.slice(i))?.[1];
    if (!key) {
      const next = arg.indexOf(';', i);
      const dropped = arg.slice(i, next < 0 ? arg.length : next);
      warnings.push(
        `curl drops “;${dropped}” from -F ${name}. To send it, quote the value (${name}="…") or use --form-string.`
      );
      end = next < 0 ? arg.length : next;
      continue;
    }
    ({ word: params[key.toLowerCase()], end } = formWord(arg, i + key.length + 1));
  }
  if (params.headers !== undefined || params.encoder !== undefined) {
    warnings.push(`The headers= and encoder= parts of -F ${name} weren’t converted.`);
  }
  if (prefix === '')
    return { name, kind: 'value', value: word, type: params.type, filename: params.filename };
  return {
    name,
    kind: 'file',
    path: word,
    type: params.type,
    filename: prefix === '<' ? '' : params.filename,
  };
}

export function parseCurl(input: string): ParseResult {
  if (!input.trim()) return { ok: false, error: '' };
  if (/\^"|\^\r?\n/.test(input)) {
    return {
      ok: false,
      error:
        'This looks like Windows cmd quoting (^"). In the browser, use Copy as cURL (bash) instead.',
    };
  }
  const split = shellSplit(input.trim());
  if ('error' in split) return { ok: false, error: split.error };
  const words = split.words;
  if (!words.length || !/(^|[/\\])curl(\.exe)?$/i.test(words[0])) {
    return { ok: false, error: 'The command should start with curl.' };
  }
  const warnings: string[] = [];
  if (split.rest) warnings.push('Everything after the first pipe, ;, && or redirect was ignored.');
  let method: string | undefined;
  const urls: string[] = [];
  const headers: [string, string][] = [];
  const data: { text: string; mode: 'data' | 'binary' | 'raw' | 'urlencode' | 'json' }[] = [];
  const form: FormField[] = [];
  let get = false;
  let head = false;
  let basicAuth: CurlRequest['basicAuth'];
  let insecure = false;
  let followRedirects = false;
  let timeoutSeconds: number | undefined;
  let uploadFile: string | undefined;

  // Headers that -b, -A, -e and --oauth2-bearer add. A -H header with the
  // same name replaces them, as in curl.
  const optionHeaders = new Set<[string, string]>();
  const namedByHeader = new Set<string>();
  const optionHeader = (name: string, value: string, join?: string) => {
    const existing = [...optionHeaders].find(([key]) => key === name);
    if (existing && join) existing[1] += join + value;
    else if (existing) existing[1] = value;
    else {
      const header: [string, string] = [name, value];
      optionHeaders.add(header);
      headers.push(header);
    }
  };

  const take = (name: string, value: string | undefined): string | undefined => {
    if (value === undefined) {
      warnings.push(`--${name} has no value and was ignored.`);
      return undefined;
    }
    return value;
  };

  const apply = (name: string, value: string | undefined) => {
    const option = ALIASES[name] ?? name;
    switch (option) {
      case 'request':
        if (take(option, value) !== undefined) method = value!.toUpperCase();
        return;
      case 'header': {
        if (take(option, value) === undefined) return;
        const header = value!;
        if (header.startsWith('@')) {
          warnings.push(`Headers read from the file ${header.slice(1)} were left out.`);
          return;
        }
        const colon = header.indexOf(':');
        namedByHeader.add(
          header
            .slice(0, colon < 0 ? -1 : colon)
            .trim()
            .toLowerCase()
        );
        if (colon < 0) {
          if (header.endsWith(';')) headers.push([header.slice(0, -1).trim(), '']);
          else warnings.push(`The header ${JSON.stringify(header)} has no colon and was left out.`);
          return;
        }
        const headerValue = header.slice(colon + 1).trim();
        if (!headerValue) return; // "Accept:" removes one of curl's own headers.
        headers.push([header.slice(0, colon).trim(), headerValue]);
        return;
      }
      case 'data':
      case 'data-raw':
      case 'data-binary':
      case 'data-urlencode':
      case 'json': {
        if (take(option, value) === undefined) return;
        const mode =
          option === 'data'
            ? 'data'
            : option === 'data-raw'
              ? 'raw'
              : option === 'data-binary'
                ? 'binary'
                : option === 'json'
                  ? 'json'
                  : 'urlencode';
        data.push({ text: value!, mode });
        return;
      }
      case 'form':
      case 'form-string': {
        if (take(option, value) === undefined) return;
        const field = formField(value!, option === 'form-string', warnings);
        if (field) form.push(field);
        return;
      }
      case 'user': {
        if (take(option, value) === undefined) return;
        const colon = value!.indexOf(':');
        if (colon < 0) {
          warnings.push('-u has no password, so curl would ask for one; it is left empty here.');
          basicAuth = { user: value!, password: '' };
        } else {
          basicAuth = { user: value!.slice(0, colon), password: value!.slice(colon + 1) };
        }
        return;
      }
      case 'cookie':
        if (take(option, value) === undefined) return;
        if (value!.includes('=')) optionHeader('Cookie', value!, ';');
        else warnings.push(`Cookies read from the file ${value} were left out.`);
        return;
      case 'user-agent':
        if (take(option, value) !== undefined) optionHeader('User-Agent', value!);
        return;
      case 'referer':
        if (take(option, value) !== undefined)
          optionHeader('Referer', value!.replace(/;auto$/, ''));
        return;
      case 'oauth2-bearer':
        if (take(option, value) !== undefined) optionHeader('Authorization', `Bearer ${value}`);
        return;
      case 'url':
        if (take(option, value) !== undefined) urls.push(value!);
        return;
      case 'max-time': {
        const seconds = Number(take(option, value));
        if (Number.isFinite(seconds) && seconds > 0) timeoutSeconds = seconds;
        return;
      }
      case 'upload-file':
        if (take(option, value) !== undefined) uploadFile = value;
        return;
      case 'get':
        get = true;
        return;
      case 'head':
        head = true;
        return;
      case 'location':
        followRedirects = true;
        return;
      case 'insecure':
        insecure = true;
        return;
      case 'proxy':
      case 'proxy-user':
      case 'cert':
      case 'key':
      case 'cacert':
      case 'resolve':
      case 'connect-to':
      case 'unix-socket':
      case 'aws-sigv4':
      case 'config':
      case 'netrc':
      case 'digest':
      case 'ntlm':
      case 'negotiate':
      case 'anyauth':
        warnings.push(`--${option} isn’t converted; set it up in your HTTP client.`);
        return;
      default:
        if (!NO_EFFECT.has(option)) {
          const shown = option.startsWith('-') ? option : `--${option}`;
          warnings.push(`${shown} isn’t converted and was ignored.`);
        }
    }
  };

  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    if (word === '--') {
      urls.push(...words.slice(i + 1));
      break;
    }
    if (word.startsWith('--') && word.length > 2) {
      let name = word.slice(2);
      let inline: string | undefined;
      const eq = name.indexOf('=');
      if (eq > 0 && LONG_WITH_ARG.has(name.slice(0, eq))) {
        inline = name.slice(eq + 1);
        name = name.slice(0, eq);
      }
      if (name.startsWith('no-') && !LONG_WITH_ARG.has(name) && !NO_EFFECT.has(name)) {
        const base = name.slice(3);
        if (base === 'location') followRedirects = false;
        else if (base === 'insecure') insecure = false;
        continue;
      }
      if (LONG_WITH_ARG.has(name)) apply(name, inline ?? words[++i]);
      else apply(name, undefined);
      continue;
    }
    if (word.startsWith('-') && word.length > 1) {
      for (let j = 1; j < word.length; j++) {
        const short = word[j];
        if (short in SHORT_WITH_ARG) {
          const rest = word.slice(j + 1);
          apply(SHORT_WITH_ARG[short], rest !== '' ? rest : words[++i]);
          break;
        }
        apply(SHORT_FLAGS[short] ?? `-${short}`, undefined);
      }
      continue;
    }
    urls.push(word);
  }

  if (!urls.length) return { ok: false, error: 'There is no URL in the command.' };
  if (urls.length > 1) warnings.push(`Only the first of ${urls.length} URLs was converted.`);
  let url = urls[0];
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
    url = `http://${url}`;
    warnings.push('The URL has no scheme; curl uses http://, so that was added.');
  }
  if (!/^https?:\/\//i.test(url)) {
    return { ok: false, error: 'Only http:// and https:// URLs can be converted.' };
  }
  if (/[[{]/.test(url) && !/\[[0-9a-f:]+\]/i.test(url)) {
    warnings.push(
      'curl expands [] and {} in URLs into several requests; the URL is used as written.'
    );
  }

  for (const header of optionHeaders) {
    if (namedByHeader.has(header[0].toLowerCase())) headers.splice(headers.indexOf(header), 1);
  }
  if (namedByHeader.has('authorization')) basicAuth = undefined;

  let body: CurlBody | undefined;
  let implicitContentType: string | undefined;
  const hasHeader = (name: string) =>
    headers.some(([key]) => key.toLowerCase() === name.toLowerCase());

  if (form.length) {
    if (data.length) {
      return { ok: false, error: 'curl refuses -d and -F in one command. Keep one of them.' };
    }
    body = { kind: 'multipart', fields: form };
    method ??= 'POST';
  } else if (data.length) {
    const fromFile = data.find(
      (part) =>
        (part.mode === 'data' || part.mode === 'binary' || part.mode === 'json') &&
        part.text.startsWith('@')
    );
    const json = data.some((part) => part.mode === 'json');
    if (json) {
      if (!hasHeader('Content-Type')) headers.push(['Content-Type', 'application/json']);
      if (!hasHeader('Accept')) headers.push(['Accept', 'application/json']);
    }
    if (fromFile && data.length === 1 && !get) {
      body = { kind: 'file', path: fromFile.text.slice(1) };
      if (fromFile.text === '@-')
        warnings.push('-d @- reads standard input; the code reads a file named “-” instead.');
      if (fromFile.mode === 'data') {
        warnings.push(
          `curl -d ${fromFile.text} drops line breaks from the file; the code sends it unchanged. --data-binary sends it unchanged too.`
        );
      }
    } else {
      if (fromFile) warnings.push(`Data read from ${fromFile.text} was left out.`);
      const joined = data
        .filter((part) => part !== fromFile)
        .map((part) => {
          if (part.mode !== 'urlencode') return part.text;
          const encoded = urlencodeArg(part.text);
          if (encoded === null)
            warnings.push(`Data read by --data-urlencode ${part.text} was left out.`);
          return encoded;
        })
        .filter((part) => part !== null)
        .join(json ? '' : '&');
      if (get) {
        if (joined !== '') url += (url.includes('?') ? '&' : '?') + joined;
      } else {
        body = { kind: 'raw', text: joined };
      }
    }
    if (!get) {
      method ??= 'POST';
      if (!json && !hasHeader('Content-Type')) {
        implicitContentType = 'application/x-www-form-urlencoded';
      }
    }
  } else if (uploadFile) {
    body = { kind: 'file', path: uploadFile };
    method ??= 'PUT';
  }
  method ??= head ? 'HEAD' : 'GET';

  return {
    ok: true,
    request: {
      method,
      url,
      headers,
      body,
      implicitContentType,
      basicAuth,
      insecure,
      followRedirects,
      timeoutSeconds,
      warnings,
    },
  };
}
