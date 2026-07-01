// Minimal repro: dual package hazard breaks `instanceof` for emmett's error classes.
//
// @event-driven-io/emmett ships separate ESM (dist/index.js) and CJS (dist/index.cjs)
// builds. If anything in the process loads the CJS build (e.g. a transitive
// dependency, or a test runner like Jest/ts-jest that transpiles to CJS) while
// app code uses the ESM build, Node treats them as two unrelated modules --
// so `IllegalStateError` from one build is not the same class as the other.
import { EmmettError, IllegalStateError } from "@event-driven-io/emmett";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { IllegalStateError: CjsIllegalStateError } = require("@event-driven-io/emmett");

const err = new CjsIllegalStateError("boom");

console.log(
  "ESM IllegalStateError === CJS IllegalStateError (should be true, is the hazard):",
  IllegalStateError === CjsIllegalStateError,
);
console.log("err.constructor.name (mangled by a named class expression, unrelated to the hazard):", err.constructor.name);
console.log(
  "BROKEN -- err (from CJS build) instanceof IllegalStateError (from ESM import):",
  err instanceof IllegalStateError,
);
console.log(
  "err instanceof CjsIllegalStateError (works only because both are from the CJS build):",
  err instanceof CjsIllegalStateError,
);

// Fix: check the errorCode instead of using `instanceof`. errorCode is a plain
// property (not a class reference), so it survives the dual-module boundary.
console.log(
  "FIXED -- EmmettError.isInstanceOf(err, EmmettError.Codes.IllegalStateError):",
  EmmettError.isInstanceOf(err, EmmettError.Codes.IllegalStateError),
);
