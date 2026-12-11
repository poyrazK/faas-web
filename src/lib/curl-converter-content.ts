/**
 * The curl converter's FAQs, for the main page and each language page. The
 * pages render them and `scripts/prerender.mjs` writes them out as FAQPage
 * data, so the text lives here once. Plain Node: no JSX, no `?raw`.
 */
import type { FaqEntry } from './faq.ts';
import type { CurlConverterLanguage } from './curl-converter.ts';

export const CURL_CONVERTER_FAQ: readonly FaqEntry[] = [
  {
    question: 'How do I convert a curl command to code?',
    answer:
      'Paste the command into the box and pick Python, JavaScript or Go. The converter reads the method, URL, headers, body, authentication and timeout, and writes code that sends the same request with requests, fetch or net/http. Anything it can’t convert is listed under the code.',
  },
  {
    question: 'How do I copy a request as curl from the browser?',
    answer:
      'Open the developer tools, go to the Network tab, right-click the request and choose Copy, then Copy as cURL. On Windows, Chrome and Edge offer Copy as cURL (bash) and (cmd): pick bash, because this converter reads Unix shell quoting.',
  },
  {
    question: 'Is it safe to paste a curl command with a token in it?',
    answer:
      'The converter runs in your browser and never sends the command anywhere. The token or cookie does end up in the generated code, though, so remove it before you share or commit the code, and read it from an environment variable instead.',
  },
  {
    question: 'What is the difference between curl -d, --data-raw, --data-binary and --json?',
    answer:
      'All four send a body and switch the method to POST. -d sends form data, reads a file for @name, and drops line breaks from that file. --data-raw treats @ as text. --data-binary sends a file exactly as it is. --json sends the data as it is and adds Content-Type: application/json and Accept: application/json.',
  },
  {
    question: 'Why does the code follow redirects when curl did not?',
    answer:
      'curl stops at a redirect unless you pass -L. fetch, requests and Go’s http.Client follow redirects by default. To stop at the first response, use redirect: "manual" in fetch, allow_redirects=False in requests, or a CheckRedirect that returns http.ErrUseLastResponse in Go.',
  },
  {
    question: 'How can I check that the code sends the same request as curl?',
    answer:
      'Point both at a webhook tester URL and compare what arrives. The code sends the same method, URL, headers and body as curl, except that a JSON body may lose or gain spaces. Where a client can’t do what curl does, such as fetch setting the Host header, the code says so in a comment.',
  },
];

export const CURL_LANGUAGE_FAQ: Readonly<Record<CurlConverterLanguage, readonly FaqEntry[]>> = {
  python: [
    {
      question: 'How do I send JSON with Python requests?',
      answer:
        'Pass the data as json=. requests serializes it and sets Content-Type: application/json. It writes the JSON with a space after commas and colons, so if a server checks a signature over the exact bytes, send the original text with data= instead. The converter does that when the JSON wouldn’t survive a round trip unchanged.',
    },
    {
      question: 'How do I upload a file with requests, like curl -F?',
      answer:
        'Pass files=, a dict of field name to (filename, file, content type). Plain form fields go in the same dict as (None, value). requests builds the multipart body and its boundary, so don’t set Content-Type yourself.',
    },
    {
      question: 'What does curl -m become in requests?',
      answer:
        'timeout=. curl -m limits the whole transfer, while requests’ timeout limits connecting and each wait for data, so a slow, steady download can run longer than the number you give.',
    },
    {
      question: 'What does curl -k become in requests?',
      answer:
        'verify=False, which turns off certificate checking and makes urllib3 print an InsecureRequestWarning. For a self-signed or internal certificate, pass verify= with the path to its CA bundle instead.',
    },
  ],
  javascript: [
    {
      question: 'Does the fetch code run in Node.js?',
      answer:
        'Yes, in Node.js 18 and later, where fetch is built in. The code uses top-level await, so save it as an .mjs file or in a package with "type": "module". File uploads use fs.openAsBlob, added in Node.js 19.8.',
    },
    {
      question: 'How do I send JSON with fetch?',
      answer:
        'Set body to JSON.stringify(data) and the Content-Type header to application/json. fetch doesn’t set that header for you: a string body goes out as text/plain;charset=UTF-8.',
    },
    {
      question: 'Can I use the code in the browser?',
      answer:
        'Drop the node: imports and use a File from an input element for uploads. The browser also ignores headers it controls, such as Cookie and Host, and a request to another origin only works if that server allows it with CORS.',
    },
    {
      question: 'What does curl -k become in fetch?',
      answer:
        'There is no fetch option to skip the certificate check. In Node.js, trust the certificate instead by pointing NODE_EXTRA_CA_CERTS at its CA file.',
    },
  ],
  go: [
    {
      question: 'How do I send a POST request with a JSON body in Go?',
      answer:
        'Build the request with http.NewRequest, passing the body as an io.Reader such as strings.NewReader, set Content-Type with req.Header.Set, and send it with an http.Client. To build the JSON from a struct, use json.Marshal and bytes.NewReader.',
    },
    {
      question: 'How do I upload a file in Go, like curl -F?',
      answer:
        'Write the parts with a mime/multipart Writer, close it, and send the buffer with the Content-Type from FormDataContentType, which carries the boundary. CreateFormFile always sends application/octet-stream, so the converter uses CreatePart when curl names a type.',
    },
    {
      question: 'What does curl -m become in Go?',
      answer:
        'http.Client’s Timeout. Like curl -m, it covers the whole exchange: connecting, sending, and reading the response body.',
    },
    {
      question: 'What does curl -k become in Go?',
      answer:
        'A Transport with tls.Config{InsecureSkipVerify: true}. It accepts any certificate, so use it only against a test server, and add the server’s CA to a cert pool for anything else.',
    },
  ],
};
