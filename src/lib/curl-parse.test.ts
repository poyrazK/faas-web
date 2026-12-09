import { describe, expect, it } from 'vitest';
import { curlEscape, parseCurl, shellSplit, type CurlRequest } from './curl-parse';
import { formPairs, jsonBody, toFetch, toGo, toPython } from './curl-generate';

function parsed(command: string): CurlRequest {
  const result = parseCurl(command);
  if (!result.ok) throw new Error(result.error);
  return result.request;
}

describe('shellSplit', () => {
  it('handles quotes, $-strings, escapes and line continuations', () => {
    expect(
      shellSplit(`curl 'a b' "c \\"d\\" \\$e" $'f\\ng\\x41' h\\ i \\\n  -j # comment`)
    ).toEqual({ words: ['curl', 'a b', 'c "d" $e', 'f\ngA', 'h i', '-j'], rest: false });
  });

  it('stops at a pipe or redirect', () => {
    expect(shellSplit('curl https://x | jq .')).toEqual({
      words: ['curl', 'https://x'],
      rest: true,
    });
    expect(shellSplit('curl "a|b" > out.json')).toEqual({ words: ['curl', 'a|b'], rest: true });
  });

  it('reports an unclosed quote', () => {
    expect(shellSplit(`curl 'abc`)).toEqual({ error: 'A single quote is never closed.' });
  });
});

describe('parseCurl', () => {
  it('reads method, headers and a JSON body', () => {
    const request = parsed(`curl -X POST https://api.example.com/orders \\
      -H 'Content-Type: application/json' -H "Authorization: Bearer abc" \\
      -d '{"item": "book", "quantity": 2}'`);
    expect(request).toMatchObject({
      method: 'POST',
      url: 'https://api.example.com/orders',
      headers: [
        ['Content-Type', 'application/json'],
        ['Authorization', 'Bearer abc'],
      ],
      body: { kind: 'raw', text: '{"item": "book", "quantity": 2}' },
      implicitContentType: undefined,
      warnings: [],
    });
    expect(jsonBody(request)).toEqual({ item: 'book', quantity: 2 });
  });

  it('defaults -d to POST with a form content type, and joins several', () => {
    const request = parsed('curl https://x.test/login -d user=ann -d "pass=a b"');
    expect(request.method).toBe('POST');
    expect(request.body).toEqual({ kind: 'raw', text: 'user=ann&pass=a b' });
    expect(request.implicitContentType).toBe('application/x-www-form-urlencoded');
  });

  it('expands combined short options and attached values', () => {
    const request = parsed('curl -sSLk -XPUT -H"X-A: 1" -m 2.5 https://x.test');
    expect(request).toMatchObject({
      method: 'PUT',
      headers: [['X-A', '1']],
      followRedirects: true,
      insecure: true,
      timeoutSeconds: 2.5,
    });
  });

  it('puts -G data in the query string', () => {
    const request = parsed(
      'curl -G https://x.test/search?a=1 --data-urlencode "q=hello world!" -d page=2'
    );
    expect(request.method).toBe('GET');
    expect(request.url).toBe('https://x.test/search?a=1&q=hello+world%21&page=2');
    expect(request.body).toBeUndefined();
  });

  it('reads --json, -u, -b, -A and --oauth2-bearer', () => {
    const request = parsed(
      `curl --json '{"a":1}' -u ann:secret -b 'sid=1; theme=dark' -A bot/1 --oauth2-bearer t0k https://x.test`
    );
    expect(request.method).toBe('POST');
    expect(request.headers).toEqual([
      ['Cookie', 'sid=1; theme=dark'],
      ['User-Agent', 'bot/1'],
      ['Authorization', 'Bearer t0k'],
      ['Content-Type', 'application/json'],
      ['Accept', 'application/json'],
    ]);
    expect(request.basicAuth).toEqual({ user: 'ann', password: 'secret' });
  });

  it('reads multipart fields and files', () => {
    const request = parsed(
      `curl -F name=ann -F 'photo=@me.png;type=image/png' -F 'bio=<bio.txt' --form-string 'x=@y' https://x.test/up`
    );
    expect(request.method).toBe('POST');
    expect(request.body).toEqual({
      kind: 'multipart',
      fields: [
        { name: 'name', kind: 'value', value: 'ann', type: undefined, filename: undefined },
        { name: 'photo', kind: 'file', path: 'me.png', type: 'image/png', filename: undefined },
        { name: 'bio', kind: 'file', path: 'bio.txt', type: undefined, filename: '' },
        { name: 'x', kind: 'value', value: '@y' },
      ],
    });
  });

  it('reads -F values the way curl does', () => {
    const request = parsed(
      `curl -F 'q=a;b' -F 'r="a;b"' -F 'j={"a":1};type=application/json' -F 'f=@"my file.txt";filename=x.txt' https://x.test`
    );
    expect(request.body).toEqual({
      kind: 'multipart',
      fields: [
        { name: 'q', kind: 'value', value: 'a', type: undefined, filename: undefined },
        { name: 'r', kind: 'value', value: 'a;b', type: undefined, filename: undefined },
        {
          name: 'j',
          kind: 'value',
          value: '{"a":1}',
          type: 'application/json',
          filename: undefined,
        },
        { name: 'f', kind: 'file', path: 'my file.txt', type: undefined, filename: 'x.txt' },
      ],
    });
    expect(request.warnings).toEqual([
      'curl drops “;b” from -F q. To send it, quote the value (q="…") or use --form-string.',
    ]);
  });

  it('lets -H replace the headers -b, -A, -e, --oauth2-bearer and -u add', () => {
    const request = parsed(
      `curl -b a=1 -b b=2 -A one -H 'User-Agent: two' -u ann:pw -H 'Authorization: Bearer h' https://x.test`
    );
    expect(request.headers).toEqual([
      ['Cookie', 'a=1;b=2'],
      ['User-Agent', 'two'],
      ['Authorization', 'Bearer h'],
    ]);
    expect(request.basicAuth).toBeUndefined();
  });

  it('warns that -d @file drops line breaks', () => {
    const request = parsed('curl -d @body.json https://x.test');
    expect(request.body).toEqual({ kind: 'file', path: 'body.json' });
    expect(request.warnings).toEqual([
      'curl -d @body.json drops line breaks from the file; the code sends it unchanged. --data-binary sends it unchanged too.',
    ]);
  });

  it('reads a browser Copy as cURL command', () => {
    const request = parsed(`curl 'https://example.com/api/items?page=2' \\
  -H 'accept: application/json' \\
  -H 'accept-language: en-US,en;q=0.9' \\
  -b 'session=abc' \\
  -H 'sec-ch-ua-mobile: ?0' \\
  --data-raw $'{"name":"it\\'s"}' \\
  --compressed`);
    expect(request.method).toBe('POST');
    expect(request.body).toEqual({ kind: 'raw', text: `{"name":"it's"}` });
    expect(request.headers.map(([key]) => key)).toEqual([
      'accept',
      'accept-language',
      'Cookie',
      'sec-ch-ua-mobile',
    ]);
    expect(request.warnings).toEqual([]);
  });

  it('adds http:// to a bare host and warns about what it drops', () => {
    const request = parsed('curl example.com --proxy http://p:8080 --frobnicate');
    expect(request.url).toBe('http://example.com');
    expect(request.warnings).toEqual([
      '--proxy isn’t converted; set it up in your HTTP client.',
      '--frobnicate isn’t converted and was ignored.',
      'The URL has no scheme; curl uses http://, so that was added.',
    ]);
  });

  it('explains input it can’t convert', () => {
    expect(parseCurl('')).toEqual({ ok: false, error: '' });
    expect(parseCurl('wget https://x.test')).toMatchObject({
      error: 'The command should start with curl.',
    });
    expect(parseCurl('curl -s')).toMatchObject({ error: 'There is no URL in the command.' });
    expect(parseCurl('curl ^"https://x.test^"')).toMatchObject({
      error: expect.stringContaining('Copy as cURL (bash)'),
    });
    expect(parseCurl('curl ftp://x.test/f')).toMatchObject({
      error: expect.stringContaining('http://'),
    });
    expect(parseCurl('curl -d a=1 -F b=2 https://x.test')).toMatchObject({
      error: 'curl refuses -d and -F in one command. Keep one of them.',
    });
  });

  it('escapes like curl --data-urlencode does', () => {
    expect(curlEscape("a b!*'()~é")).toBe('a+b%21%2A%27%28%29~%C3%A9');
  });
});

describe('generators', () => {
  const post = parsed(
    `curl -X POST https://api.example.com/orders -H 'Content-Type: application/json' -H 'X-Trace: 1' -d '{"item":"book","quantity":2,"gift":false,"note":null}'`
  );

  it('writes fetch', () => {
    expect(toFetch(post)).toBe(`const response = await fetch('https://api.example.com/orders', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Trace': '1',
  },
  body: JSON.stringify({
    "item": "book",
    "quantity": 2,
    "gift": false,
    "note": null
  }),
});

console.log(response.status, await response.text());
`);
  });

  it('writes Python requests', () => {
    expect(toPython(post)).toBe(`import requests

headers = {
    'X-Trace': '1',
}

json_data = {
    'item': 'book',
    'quantity': 2,
    'gift': False,
    'note': None,
}

response = requests.post('https://api.example.com/orders', headers=headers, json=json_data)
print(response.status_code, response.text)
`);
  });

  it('writes Go net/http', () => {
    expect(toGo(post)).toBe(`package main

import (
\t"fmt"
\t"io"
\t"log"
\t"net/http"
\t"strings"
)

func main() {
\tbody := strings.NewReader(\`{"item":"book","quantity":2,"gift":false,"note":null}\`)
\treq, err := http.NewRequest("POST", "https://api.example.com/orders", body)
\tif err != nil {
\t\tlog.Fatal(err)
\t}
\treq.Header.Set("Content-Type", "application/json")
\treq.Header.Set("X-Trace", "1")
\tresp, err := http.DefaultClient.Do(req)
\tif err != nil {
\t\tlog.Fatal(err)
\t}
\tdefer resp.Body.Close()
\trespBody, err := io.ReadAll(resp.Body)
\tif err != nil {
\t\tlog.Fatal(err)
\t}
\tfmt.Println(resp.StatusCode, string(respBody))
}
`);
  });

  it('keeps JSON as text when a round trip would change it', () => {
    const big = parsed(
      `curl https://x.test -H 'content-type: application/json' -d '{"id": 9007199254740993}'`
    );
    expect(jsonBody(big)).toBeUndefined();
    expect(toPython(big)).toContain(`data = '{"id": 9007199254740993}'`);
  });

  it('turns form bodies into params, keeping duplicate keys', () => {
    const form = parsed('curl https://x.test -d a=1 -d a=2 -d b=x%20y');
    expect(formPairs(form)).toEqual([
      ['a', '1'],
      ['a', '2'],
      ['b', 'x y'],
    ]);
    expect(toFetch(form)).toContain(`body: new URLSearchParams([
    ['a', '1'],
    ['a', '2'],
    ['b', 'x y'],
  ]),`);
    expect(toPython(form)).toContain(`data = [
    ('a', '1'),
    ('a', '2'),
    ('b', 'x y'),
]`);
  });

  it('writes basic auth, timeouts and -k for each language', () => {
    const request = parsed('curl -k -m 5 -u ann:pw https://x.test');
    expect(toFetch(request)).toContain("Authorization: 'Basic ' + btoa('ann:pw'),");
    expect(toFetch(request)).toContain('signal: AbortSignal.timeout(5000),');
    expect(toPython(request)).toContain(
      "requests.get('https://x.test', auth=('ann', 'pw'), timeout=5, verify=False)"
    );
    const go = toGo(request);
    expect(go).toContain('req.SetBasicAuth("ann", "pw")');
    expect(go).toContain('Timeout: 5 * time.Second,');
    expect(go).toContain('"crypto/tls"');
  });

  it('writes multipart uploads', () => {
    const request = parsed(
      `curl -F name=ann -F 'photo=@pics/me.png;type=image/png' https://x.test/up`
    );
    expect(toFetch(request)).toContain(
      "form.append('photo', await openAsBlob('pics/me.png', { type: 'image/png' }), 'me.png');"
    );
    expect(toPython(request)).toContain(
      "'photo': ('me.png', open('pics/me.png', 'rb'), 'image/png'),"
    );
    expect(toGo(request)).toContain('addFile("photo", "pics/me.png", "me.png", "image/png")');
    expect(toGo(request)).toContain('form.WriteField("name", "ann")');
  });

  it('folds repeated headers for fetch and requests, and keeps them for Go', () => {
    const request = parsed(`curl -H 'X-A: 1' -H 'x-a: 2' -H 'Host: api.test' https://x.test`);
    expect(toFetch(request)).toContain(`headers: {
    'X-A': '1, 2',
  },`);
    expect(toFetch(request)).toContain('// curl sent Host: api.test. fetch can’t set Host;');
    expect(toPython(request)).toContain(`headers = {
    'X-A': '1, 2',
    'Host': 'api.test',
}`);
    expect(toGo(request)).toContain(
      'req.Header.Set("X-A", "1")\n\treq.Header.Add("x-a", "2")\n\treq.Host = "api.test"'
    );
  });

  it('writes typed and repeated form fields', () => {
    const request = parsed(
      `curl -F 'j={"a":1};type=application/json' -F a=1 -F a=2 https://x.test`
    );
    expect(toPython(request)).toContain(`files = [
    ('j', (None, '{"a":1}', 'application/json')),
    ('a', (None, '1')),
    ('a', (None, '2')),
]`);
    expect(toFetch(request)).toContain(
      '// curl also sends Content-Type: application/json with the j field; FormData can’t.'
    );
    expect(toGo(request)).toContain(
      'addPart("j", "", "application/json", strings.NewReader(`{"a":1}`))'
    );
  });

  it('uses requests.request for other methods and encodes non-ASCII text', () => {
    const request = parsed(`curl -X PURGE https://x.test -H 'content-type: text/plain' -d 'héllo'`);
    expect(toPython(request)).toContain("data = 'héllo'.encode()");
    expect(toPython(request)).toContain("requests.request('PURGE', 'https://x.test'");
  });
});
