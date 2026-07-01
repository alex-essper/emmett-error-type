# emmett-error-type

Minimal repro of a dual-package hazard in `@event-driven-io/emmett`: `error instanceof IllegalStateError` (and the other exported error classes) can return `false` even for a genuine `IllegalStateError`.

## Root cause

`@event-driven-io/emmett` publishes separate ESM (`dist/index.js`) and CJS (`dist/index.cjs`) builds, bundled independently rather than one re-exporting the other. If anything in the process loads the CJS build (a transitive dependency, or a test runner like Jest/ts-jest that transpiles to CJS) while application code imports the ESM build, Node treats them as two unrelated modules. The `IllegalStateError` class from one build is not the same object as the `IllegalStateError` class from the other, so `instanceof` fails across that boundary.

This is a general hazard of shipping dual ESM/CJS builds, not a bug specific to emmett. The `_IllegalStateError` name you see on `err.constructor.name` is an unrelated artifact of the source using a named class expression (`class _IllegalStateError extends EmmettError`) — it doesn't cause the `instanceof` failure, just looks suspicious while debugging it.

## Run it

```sh
npm install
node repro.js
```

Output:

```
ESM IllegalStateError === CJS IllegalStateError (should be true, is the hazard): false
err.constructor.name (mangled by a named class expression, unrelated to the hazard): _IllegalStateError
BROKEN -- err (from CJS build) instanceof IllegalStateError (from ESM import): false
err instanceof CjsIllegalStateError (works only because both are from the CJS build): true
FIXED -- EmmettError.isInstanceOf(err, EmmettError.Codes.IllegalStateError): true
```

## Fix

Don't use `instanceof` on emmett's error classes. Use the `errorCode`-based check the package already exports, which is a plain property comparison and survives the dual-module boundary:

```js
import { EmmettError } from "@event-driven-io/emmett";

if (EmmettError.isInstanceOf(err, EmmettError.Codes.IllegalStateError)) {
  // ...
}
```

Other options:
- Avoid mixing `import`/`require` of the same package in one process (e.g. make sure your test runner resolves the same module condition as your app runtime).
- As a last resort, the package itself could ship ESM-only to eliminate the hazard entirely — a maintainer-side, breaking change, not something to work around locally.
