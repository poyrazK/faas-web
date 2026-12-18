**`SyntaxError: Cannot use import statement outside a module` means code
with `import` was loaded as CommonJS.** Node decides how to load a file before
it runs it: `.mjs` files and `.js` files under a `package.json` with
`"type": "module"` are ES modules, `.cjs` files and `.js` files under
`"type": "commonjs"` are CommonJS. A file with `import` in the second group
fails. Make the declared type match the syntax:

```json
{
  "type": "module"
}
```

Or rename the file to `.mjs`. If the project is CommonJS on purpose, use
`require()` in that file, or load the ES module with `await import()`.

Recent Node versions hide the error in one case. With no `"type"` field at
all, Node 26 reparses an `import` file as an ES module and only warns. Node
26 printed this on 18 December 2026 for the same two-line file in four
setups:

| Setup                           | Result                                                                    |
| ------------------------------- | ------------------------------------------------------------------------- |
| No `package.json`               | Runs as an ES module                                                      |
| `package.json` without `"type"` | Runs, with warning `MODULE_TYPELESS_PACKAGE_JSON`: add `"type": "module"` |
| `"type": "commonjs"`            | `SyntaxError: Cannot use import statement outside a module`               |
| The file renamed to `.cjs`      | `SyntaxError: Cannot use import statement outside a module`               |

So on current Node the error points to an explicit CommonJS declaration, or
to a tool that loads files its own way: Jest, `ts-node`, an older Node, or a
browser.

## Common causes

### 1. The package says CommonJS

`"type": "commonjs"` in `package.json`, often added by a template or a
`npm init` default, makes every `.js` file CommonJS. Change it to
`"type": "module"` if the code uses `import` throughout. Then check for the
opposite error in files that still use `require`:

```text
ReferenceError: require is not defined in ES module scope, you can use import instead
```

Convert those to `import`, rename them to `.cjs`, or use
`createRequire(import.meta.url)` where a CommonJS-only package needs it.

### 2. TypeScript compiled to the wrong format

`tsc` follows `module` in `tsconfig.json`. With `"module": "nodenext"`, the
output format follows the package's `"type"`, so the compiled `.js` files and
`package.json` agree. With `"module": "esnext"` in a CommonJS package, the
output keeps `import`, and a package declared `"type": "commonjs"` fails at
start. Running `.ts` files with `ts-node` has the same split. Node's own type
stripping, on by default since Node 23.6, follows the same rules as plain
`.js`.

### 3. Jest loads an ES-module dependency

Jest runs tests as CommonJS by default and doesn't transform files in
`node_modules`. A dependency that ships only ES modules fails inside the test
run. Jest 29 reports `SyntaxError: Cannot use import statement outside a
module` under "Jest encountered an unexpected token". Jest 30 printed this on
18 December 2026:

```text
Must use import to load ES Module: …/node_modules/esm-only/index.js
The file contains ESM syntax (import/export) that could not be executed as CommonJS.
```

Its own suggestions are the fixes: let Babel transform that package by
excluding it from `transformIgnorePatterns`, run Jest in ES module mode, or use
Node 24.9 or later, where Jest supports `require()` of ES modules natively.

### 4. An old Node version

Node 18 has no syntax detection and can't `require()` an ES module. A
package-less script with `import` fails there even though it runs on your
machine. Check `node --version` where it fails, and declare the version you
test with in `engines.node` or `.nvmrc`.

### 5. A browser script

In a browser the message is `Uncaught SyntaxError: Cannot use import
statement outside a module`, from a `<script>` tag without `type="module"`:

```html
<script type="module" src="/app.js"></script>
```

## What platforms run by default

Checked 18 December 2026. Every one of these defaults is new enough to detect
ES module syntax, so a deploy that fails with this error usually has a
`"type": "commonjs"` or compiled output that doesn't match its package type.

| Platform           | Node.js when none is declared       |
| ------------------ | ----------------------------------- |
| Heroku             | 26.x                                |
| Render             | 24.22.1 for new services            |
| Netlify            | 24, pinned to the site when created |
| Railway (Railpack) | The current LTS                     |
| Gregale            | 24                                  |

## Running a Node app on Gregale

- **Check the start command.** Gregale runs `npm run start:prod` if it exists,
  otherwise `npm run start`, otherwise `node` on `main`, `server.js`, `app.js`
  or `index.js`. For TypeScript, the start script must run the compiled
  output, such as `node dist/server.js`. `gregale deploy --dry-run` shows the
  command it found. See [deploy Express](/docs/deploy-express).
- **Read the error from the failed deployment.** `gregale logs my-api --latest-failure`
  prints the newest failed deployment's build and deploy entries, including
  the `SyntaxError` and the file it names.
- **Modules loaded by a name built at runtime may need the whole
  `node_modules`.** Gregale ships only the dependency files the start command
  loads. A plugin system that picks packages from a config file can be missed
  and fail with `Cannot find module`. Set `trace_dependencies: false` in
  `gregale.yaml` for that app. See [Builds](/docs/build).

Related: [npm ERR! code ELIFECYCLE](/articles/npm-err-code-elifecycle),
[ModuleNotFoundError](/articles/modulenotfounderror-no-module-named) for
Python, and [attempted relative import with no known parent package](/articles/attempted-relative-import-with-no-known-parent-package).

Sources: Node.js [modules: packages](https://nodejs.org/api/packages.html)
and [ECMAScript modules](https://nodejs.org/api/esm.html), TypeScript's
[`module` option](https://www.typescriptlang.org/tsconfig/#module), Jest's
[ECMAScript modules](https://jestjs.io/docs/ecmascript-modules) and
[`transformIgnorePatterns`](https://jestjs.io/docs/configuration#transformignorepatterns-arraystring),
and the platform docs listed in the [ELIFECYCLE guide](/articles/npm-err-code-elifecycle#default-node-version-on-build-platforms),
checked 18 December 2026. The Node 26 and Jest 30 output was reproduced the
same day.
