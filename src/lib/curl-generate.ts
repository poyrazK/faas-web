/**
 * Turns a parsed curl request (`curl-parse.ts`) into JavaScript fetch, Python
 * requests or Go net/http code. Pure string work, so it runs in the browser
 * and in tests alike.
 */
import type { CurlRequest, FormField } from './curl-parse';

export type CurlLanguage = 'javascript' | 'python' | 'go';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/* ------------------------------------------------------------------ helpers */

function headerValue(request: CurlRequest, name: string): string | undefined {
  return request.headers.find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];
}

function contentType(request: CurlRequest): string {
  return (headerValue(request, 'Content-Type') ?? request.implicitContentType ?? '').toLowerCase();
}

/** Removes whitespace outside strings, to compare JSON text with its re-serialized form. */
function minifyJson(text: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      out += char;
      if (char === '\\') out += text[++i] ?? '';
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
      out += char;
    } else if (!/\s/.test(char)) {
      out += char;
    }
  }
  return out;
}

/**
 * The body as a JSON value, when it is JSON and survives a round trip
 * unchanged. Big integers or `1.0` would not, so those stay text.
 */
export function jsonBody(request: CurlRequest): Json | undefined {
  if (request.body?.kind !== 'raw' || !/[/+]json\b/.test(contentType(request))) return undefined;
  try {
    const value = JSON.parse(request.body.text) as Json;
    return JSON.stringify(value) === minifyJson(request.body.text) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** The body as name/value pairs, for a form body that decodes cleanly. */
export function formPairs(request: CurlRequest): [string, string][] | undefined {
  if (request.body?.kind !== 'raw') return undefined;
  if (!contentType(request).startsWith('application/x-www-form-urlencoded')) return undefined;
  const text = request.body.text;
  if (!text || /[\s]/.test(text)) return undefined;
  try {
    return text.split('&').map((pair) => {
      const eq = pair.indexOf('=');
      if (eq <= 0) throw new Error('not a pair');
      const decode = (part: string) => decodeURIComponent(part.replace(/\+/g, ' '));
      return [decode(pair.slice(0, eq)), decode(pair.slice(eq + 1))];
    });
  } catch {
    return undefined;
  }
}

const isMultipartHeader = ([key, value]: [string, string]) =>
  key.toLowerCase() === 'content-type' && value.toLowerCase().startsWith('multipart/');

/**
 * Repeated headers folded into one, as HTTP allows (`a, b`; cookies use
 * `; `). fetch and requests keep only one value per name.
 */
function combinedHeaders(headers: [string, string][]): [string, string][] {
  const out: [string, string][] = [];
  const at = new Map<string, number>();
  for (const [key, value] of headers) {
    const lower = key.toLowerCase();
    const index = at.get(lower);
    if (index === undefined) {
      at.set(lower, out.length);
      out.push([key, value]);
    } else {
      out[index] = [out[index][0], `${out[index][1]}${lower === 'cookie' ? '; ' : ', '}${value}`];
    }
  }
  return out;
}

function basename(path: string): string {
  return path.split(/[/\\]/).pop() || path;
}

/* --------------------------------------------------------------- JavaScript */

function jsString(text: string): string {
  return `'${JSON.stringify(text).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;
}

function jsKey(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? key : jsString(key);
}

function indent(text: string, by: string): string {
  return text.replace(/\n/g, `\n${by}`);
}

export function toFetch(request: CurlRequest): string {
  const imports: string[] = [];
  const before: string[] = [];
  const options: string[] = [];
  const json = jsonBody(request);
  const pairs = json === undefined ? formPairs(request) : undefined;
  const body = request.body;
  let headers = request.headers;
  if (body?.kind === 'multipart') {
    headers = headers.filter((header) => !isMultipartHeader(header));
    if (body.fields.some((field) => field.kind === 'file')) {
      imports.push("import { openAsBlob } from 'node:fs';");
    }
    before.push('const form = new FormData();');
    for (const field of body.fields) {
      const name = jsString(field.name);
      const type = field.type ? `, { type: ${jsString(field.type)} }` : '';
      const untyped = (part: string) =>
        field.type
          ? `// curl also sends Content-Type: ${field.type} with ${part}; FormData can’t.`
          : '';
      if (field.kind === 'value' && field.filename !== undefined) {
        before.push(
          `form.append(${name}, new Blob([${jsString(field.value)}]${type}), ${jsString(field.filename)});`
        );
      } else if (field.kind === 'value') {
        before.push(
          untyped(`the ${field.name} field`),
          `form.append(${name}, ${jsString(field.value)});`
        );
      } else if (field.filename === '') {
        before.push(
          '// FormData sends line breaks in text fields as \\r\\n.',
          untyped(`the ${field.name} field`),
          `form.append(${name}, await (await openAsBlob(${jsString(field.path)})).text());`
        );
      } else {
        const blob = `await openAsBlob(${jsString(field.path)}${type})`;
        before.push(
          `form.append(${name}, ${blob}, ${jsString(field.filename ?? basename(field.path))});`
        );
      }
    }
  }
  if (body?.kind === 'file') imports.push("import { readFile } from 'node:fs/promises';");
  const host = headers.find(([key]) => key.toLowerCase() === 'host');
  headers = combinedHeaders(headers.filter((header) => header !== host));

  if (request.method !== 'GET') options.push(`method: ${jsString(request.method)},`);
  const headerLines = headers.map(([key, value]) => `${jsKey(key)}: ${jsString(value)},`);
  if (request.implicitContentType && body?.kind === 'raw' && !pairs) {
    headerLines.push(`'Content-Type': ${jsString(request.implicitContentType)},`);
  }
  if (request.basicAuth) {
    const { user, password } = request.basicAuth;
    headerLines.push(`Authorization: 'Basic ' + btoa(${jsString(`${user}:${password}`)}),`);
  }
  if (headerLines.length) options.push(`headers: {\n  ${headerLines.join('\n  ')}\n},`);

  if (json !== undefined) {
    options.push(`body: JSON.stringify(${indent(JSON.stringify(json, null, 2), '')}),`);
  } else if (pairs) {
    const unique = new Set(pairs.map(([key]) => key)).size === pairs.length;
    options.push(
      unique
        ? `body: new URLSearchParams({\n  ${pairs.map(([k, v]) => `${jsKey(k)}: ${jsString(v)},`).join('\n  ')}\n}),`
        : `body: new URLSearchParams([\n  ${pairs.map(([k, v]) => `[${jsString(k)}, ${jsString(v)}],`).join('\n  ')}\n]),`
    );
  } else if (body?.kind === 'raw') {
    options.push(`body: ${jsString(body.text)},`);
  } else if (body?.kind === 'file') {
    options.push(`body: await readFile(${jsString(body.path)}),`);
  } else if (body?.kind === 'multipart') {
    options.push('body: form,');
  }
  if (request.timeoutSeconds) {
    options.push(`signal: AbortSignal.timeout(${Math.round(request.timeoutSeconds * 1000)}),`);
  }

  const lines: string[] = [];
  if (imports.length) lines.push(...imports, '');
  if (request.insecure) {
    lines.push(
      '// curl -k skipped the TLS certificate check. fetch has no option for that:',
      '// fix the certificate, or in Node point NODE_EXTRA_CA_CERTS at its CA.'
    );
  }
  if (host) {
    lines.push(
      `// curl sent Host: ${host[1]}. fetch can’t set Host; put that name in the URL,`,
      '// or use node:http, whose request() takes a Host header.'
    );
  }
  if (before.length) lines.push(...before.filter(Boolean), '');
  const call = options.length
    ? `const response = await fetch(${jsString(request.url)}, {\n  ${indent(options.join('\n'), '  ')}\n});`
    : `const response = await fetch(${jsString(request.url)});`;
  lines.push(call, '', 'console.log(response.status, await response.text());');
  return `${lines.join('\n')}\n`;
}

/* ------------------------------------------------------------------- Python */

function pyString(text: string): string {
  let out = "'";
  for (const char of text) {
    const code = char.codePointAt(0)!;
    if (char === '\\') out += '\\\\';
    else if (char === "'") out += "\\'";
    else if (char === '\n') out += '\\n';
    else if (char === '\r') out += '\\r';
    else if (char === '\t') out += '\\t';
    else if (code < 0x20 || code === 0x7f) out += `\\x${code.toString(16).padStart(2, '0')}`;
    else out += char;
  }
  return `${out}'`;
}

function pyValue(value: Json, depth = 0): string {
  const pad = '    '.repeat(depth + 1);
  const end = '    '.repeat(depth);
  if (value === null) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  if (typeof value === 'number') return JSON.stringify(value);
  if (typeof value === 'string') return pyString(value);
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return `[\n${value.map((item) => `${pad}${pyValue(item, depth + 1)},`).join('\n')}\n${end}]`;
  }
  const entries = Object.entries(value);
  if (!entries.length) return '{}';
  return `{\n${entries.map(([k, v]) => `${pad}${pyString(k)}: ${pyValue(v, depth + 1)},`).join('\n')}\n${end}}`;
}

function pyDict(entries: [string, string][]): string {
  return `{\n${entries.map(([k, v]) => `    ${pyString(k)}: ${v},`).join('\n')}\n}`;
}

const PY_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

export function toPython(request: CurlRequest): string {
  const json = jsonBody(request);
  const pairs = json === undefined ? formPairs(request) : undefined;
  const body = request.body;
  const blocks: string[] = [];
  const args: string[] = [pyString(request.url)];

  let headers = request.headers.filter(
    ([key, value]) =>
      !(json !== undefined && key.toLowerCase() === 'content-type' && value === 'application/json')
  );
  if (body?.kind === 'multipart') headers = headers.filter((header) => !isMultipartHeader(header));
  if (request.implicitContentType && body?.kind === 'raw' && !pairs) {
    headers = [...headers, ['Content-Type', request.implicitContentType]];
  }
  headers = combinedHeaders(headers);
  if (headers.length) {
    blocks.push(`headers = ${pyDict(headers.map(([k, v]) => [k, pyString(v)]))}`);
    args.push('headers=headers');
  }

  if (json !== undefined) {
    blocks.push(`json_data = ${pyValue(json)}`);
    args.push('json=json_data');
  } else if (pairs) {
    const unique = new Set(pairs.map(([key]) => key)).size === pairs.length;
    blocks.push(
      unique
        ? `data = ${pyDict(pairs.map(([k, v]) => [k, pyString(v)]))}`
        : `data = [\n${pairs.map(([k, v]) => `    (${pyString(k)}, ${pyString(v)}),`).join('\n')}\n]`
    );
    args.push('data=data');
  } else if (body?.kind === 'raw') {
    // A str body is sent as Latin-1; encode anything else as UTF-8.
    const encode = /[\u0080-\u{10ffff}]/u.test(body.text) ? '.encode()' : '';
    blocks.push(`data = ${pyString(body.text)}${encode}`);
    args.push('data=data');
  } else if (body?.kind === 'file') {
    blocks.push(`with open(${pyString(body.path)}, 'rb') as f:\n    data = f.read()`);
    args.push('data=data');
  } else if (body?.kind === 'multipart') {
    const unique = new Set(body.fields.map((field) => field.name)).size === body.fields.length;
    blocks.push(
      unique
        ? `files = ${pyDict(body.fields.map((field) => [field.name, pyFormValue(field)]))}`
        : `files = [\n${body.fields.map((field) => `    (${pyString(field.name)}, ${pyFormValue(field)}),`).join('\n')}\n]`
    );
    args.push('files=files');
  }
  if (request.basicAuth) {
    args.push(
      `auth=(${pyString(request.basicAuth.user)}, ${pyString(request.basicAuth.password)})`
    );
  }
  if (request.timeoutSeconds) args.push(`timeout=${request.timeoutSeconds}`);
  if (request.insecure) args.push('verify=False');

  const method = request.method;
  const call = PY_METHODS.has(method)
    ? `requests.${method.toLowerCase()}(${args.join(', ')})`
    : `requests.request(${[pyString(method), ...args].join(', ')})`;
  return `import requests\n\n${blocks.map((block) => `${block}\n\n`).join('')}response = ${call}\nprint(response.status_code, response.text)\n`;
}

/** A requests `files` entry: (filename or None, content[, content type]). */
function pyFormValue(field: FormField): string {
  let filename: string | undefined;
  let content: string;
  if (field.kind === 'value') {
    filename = field.filename;
    content = pyString(field.value);
  } else {
    filename = field.filename === '' ? undefined : (field.filename ?? basename(field.path));
    content = `open(${pyString(field.path)}, 'rb')`;
  }
  const parts = [filename === undefined ? 'None' : pyString(filename), content];
  if (field.type) parts.push(pyString(field.type));
  return `(${parts.join(', ')})`;
}

/* ----------------------------------------------------------------------- Go */

/** A Go string literal: a raw `string` when that saves escaping quotes or line breaks. */
function goString(text: string): string {
  const needsEscapes = /["\\\n]/.test(text);
  // Go drops \r from raw strings, and other control characters are clearer escaped.
  const rawSafe = ![...text].some((char) => {
    const code = char.charCodeAt(0);
    return char === '`' || code === 0x7f || (code < 0x20 && char !== '\n');
  });
  return needsEscapes && rawSafe ? `\`${text}\`` : JSON.stringify(text);
}

const q = (text: string) => JSON.stringify(text);

export function toGo(request: CurlRequest): string {
  const imports = new Set(['fmt', 'io', 'log', 'net/http']);
  const pre: string[] = [];
  const post: string[] = [];
  const body = request.body;
  let bodyArg = 'nil';
  let headers = request.headers;

  if (body?.kind === 'raw') {
    imports.add('strings');
    pre.push(`body := strings.NewReader(${goString(body.text)})`);
    bodyArg = 'body';
  } else if (body?.kind === 'file') {
    imports.add('os');
    pre.push(
      `body, err := os.Open(${q(body.path)})`,
      'if err != nil {\n\tlog.Fatal(err)\n}',
      'defer body.Close()'
    );
    bodyArg = 'body';
  } else if (body?.kind === 'multipart') {
    imports.add('bytes').add('mime/multipart');
    headers = headers.filter((header) => !isMultipartHeader(header));
    pre.push('var body bytes.Buffer', 'form := multipart.NewWriter(&body)');
    const plain = (field: FormField) =>
      field.kind === 'value' && field.type === undefined && field.filename === undefined;
    if (body.fields.some((field) => !plain(field))) {
      imports.add('net/textproto');
      pre.push(
        [
          '// addPart writes one form part with the file name and type curl -F gives it.',
          'addPart := func(field, filename, contentType string, content io.Reader) {',
          '\tdisposition := fmt.Sprintf("form-data; name=%q", field)',
          '\tif filename != "" {\n\t\tdisposition += fmt.Sprintf("; filename=%q", filename)\n\t}',
          '\theader := make(textproto.MIMEHeader)',
          '\theader.Set("Content-Disposition", disposition)',
          '\tif contentType != "" {\n\t\theader.Set("Content-Type", contentType)\n\t}',
          '\tpart, err := form.CreatePart(header)',
          '\tif err != nil {\n\t\tlog.Fatal(err)\n\t}',
          '\tif _, err := io.Copy(part, content); err != nil {\n\t\tlog.Fatal(err)\n\t}',
          '}',
        ].join('\n')
      );
    }
    if (body.fields.some((field) => field.kind === 'file')) {
      imports.add('os');
      pre.push(
        [
          'addFile := func(field, path, filename, contentType string) {',
          '\tfile, err := os.Open(path)',
          '\tif err != nil {\n\t\tlog.Fatal(err)\n\t}',
          '\tdefer file.Close()',
          '\taddPart(field, filename, contentType, file)',
          '}',
        ].join('\n')
      );
    }
    for (const field of body.fields) {
      if (field.kind === 'value' && plain(field)) {
        pre.push(
          `if err := form.WriteField(${q(field.name)}, ${goString(field.value)}); err != nil {\n\tlog.Fatal(err)\n}`
        );
      } else if (field.kind === 'value') {
        imports.add('strings');
        pre.push(
          `addPart(${q(field.name)}, ${q(field.filename ?? '')}, ${q(field.type ?? '')}, strings.NewReader(${goString(field.value)}))`
        );
      } else if (field.filename === '') {
        // -F 'name=<file' sends the file's text as a plain field.
        pre.push(`addFile(${q(field.name)}, ${q(field.path)}, "", ${q(field.type ?? '')})`);
      } else {
        pre.push(
          `addFile(${q(field.name)}, ${q(field.path)}, ${q(field.filename ?? basename(field.path))}, ${q(field.type ?? 'application/octet-stream')})`
        );
      }
    }
    pre.push('if err := form.Close(); err != nil {\n\tlog.Fatal(err)\n}');
    bodyArg = '&body';
    post.push('req.Header.Set("Content-Type", form.FormDataContentType())');
  }

  const seen = new Set<string>();
  for (const [key, value] of headers) {
    if (key.toLowerCase() === 'host') {
      post.push(`req.Host = ${q(value)}`);
      continue;
    }
    const first = !seen.has(key.toLowerCase());
    seen.add(key.toLowerCase());
    post.push(`req.Header.${first ? 'Set' : 'Add'}(${q(key)}, ${q(value)})`);
  }
  if (request.implicitContentType && body?.kind === 'raw') {
    post.push(`req.Header.Set("Content-Type", ${q(request.implicitContentType)})`);
  }
  if (request.basicAuth) {
    post.push(`req.SetBasicAuth(${q(request.basicAuth.user)}, ${q(request.basicAuth.password)})`);
  }

  let client = 'http.DefaultClient';
  const clientLines: string[] = [];
  if (request.timeoutSeconds || request.insecure) {
    const fields: string[] = [];
    if (request.timeoutSeconds) {
      imports.add('time');
      const seconds = request.timeoutSeconds;
      fields.push(
        Number.isInteger(seconds)
          ? `\tTimeout: ${seconds} * time.Second,`
          : `\tTimeout: time.Duration(${seconds} * float64(time.Second)),`
      );
    }
    if (request.insecure) {
      imports.add('crypto/tls');
      fields.push(
        '\t// curl -k: skips the TLS certificate check. Remove before production.',
        '\tTransport: &http.Transport{\n\t\tTLSClientConfig: &tls.Config{InsecureSkipVerify: true},\n\t},'
      );
    }
    clientLines.push(`client := &http.Client{\n${fields.join('\n')}\n}`);
    client = 'client';
  }

  const statements = [
    ...pre,
    `req, err := http.NewRequest(${q(request.method)}, ${q(request.url)}, ${bodyArg})`,
    'if err != nil {\n\tlog.Fatal(err)\n}',
    ...post,
    ...clientLines,
    `resp, err := ${client}.Do(req)`,
    'if err != nil {\n\tlog.Fatal(err)\n}',
    'defer resp.Body.Close()',
    'respBody, err := io.ReadAll(resp.Body)',
    'if err != nil {\n\tlog.Fatal(err)\n}',
    'fmt.Println(resp.StatusCode, string(respBody))',
  ];
  const importBlock = [...imports]
    .sort()
    .map((name) => `\t${q(name)}`)
    .join('\n');
  const main = statements.map((statement) => `\t${statement.replace(/\n/g, '\n\t')}`).join('\n');
  return `package main\n\nimport (\n${importBlock}\n)\n\nfunc main() {\n${main}\n}\n`;
}

export function generate(request: CurlRequest, language: CurlLanguage): string {
  if (language === 'python') return toPython(request);
  if (language === 'go') return toGo(request);
  return toFetch(request);
}
