// Unit tests for tools/static-checks.mjs: the CSP parser and the notices check. Run: cd tools && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { cspFindings, cspMetas, parseCsp, licenseOk, noticesFindings } from "../static-checks.mjs";

const ROOT = join(fileURLToPath(import.meta.url), "../../..");
const BAD = join(ROOT, "tools/fixtures/bad-lens");
const codes = (f) => [...new Set(f.map((x) => x.code))].sort();

// The CSP of the three real lens dists (lens/xray, lens/arena, lens/film) and of the stub.
const REAL = [
  `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; form-action 'none'; base-uri 'none'`,
  `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'`,
];

test("real policies pass", () => { for (const p of REAL) assert.deepEqual(cspFindings([p]), []); });

test("every fetch directive refuses a source past 'self' (the quote bug)", () => {
  for (const d of ["connect-src", "default-src", "script-src", "img-src", "font-src", "media-src", "frame-src", "worker-src", "form-action", "style-src", "object-src", "child-src", "manifest-src"]) {
    for (const bad of ["*", "https:", "wss:", "http://example.com", "https://cdn.example.com:8443/x", "example.com", "192.168.0.12", "127.0.0.1:47811", "localhost:*", "*.example.com", "*:*", "self"]) {
      const p = `default-src 'self'; form-action 'none'; ${d} 'self' ${bad}`;
      assert.ok(cspFindings([p]).some((f) => f.code === "CSP_WEAK" && f.detail.includes(bad)), `${d} ${bad}`);
    }
    // The bad source comes first, then a quote later in the same policy.
    assert.ok(cspFindings([`${d} * 'self'; default-src 'none'; form-action 'none'`]).some((f) => f.code === "CSP_WEAK"), d + " first");
  }
});

test("allowed sources: 'self', 'none', data:, blob:, keywords, nonce, hash", () => {
  const p = `default-src 'none'; form-action 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval' 'sha256-abc123+/='; connect-src 'none'; upgrade-insecure-requests`;
  assert.deepEqual(cspFindings([p]), []);
});

test("a policy needs default-src and form-action; no policy is CSP_MISSING", () => {
  assert.deepEqual(codes(cspFindings([])), ["CSP_MISSING"]);
  assert.ok(cspFindings([`script-src 'self'; form-action 'none'`]).some((f) => f.detail === "no default-src"));
  assert.ok(cspFindings([`default-src 'none'`]).some((f) => /form-action/.test(f.detail)));
});

test("cspMetas reads quotes, both quote styles and skips comments", () => {
  const html = `<head><!-- <meta http-equiv="Content-Security-Policy" content="default-src *"> -->
    <meta http-equiv='Content-Security-Policy' content="default-src 'self'; connect-src *">
    <META CONTENT="img-src 'none'" HTTP-EQUIV="content-security-policy">
    <meta name="x" content="default-src *"></head>`;
  assert.deepEqual(cspMetas(html), [`default-src 'self'; connect-src *`, `img-src 'none'`]);
  assert.deepEqual(parseCsp(`default-src 'self'; connect-src *`).map((d) => d.name), ["default-src", "connect-src"]);
});

test("licenseOk: the allowed list, SPDX OR and AND, and the refusals", () => {
  for (const ok of ["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD", "(MIT OR GPL-3.0)", "MIT AND ISC", "mit"]) assert.ok(licenseOk(ok), ok);
  for (const bad of ["GPL-3.0-only", "AGPL-3.0", "LGPL-2.1", "MPL-2.0", "UNLICENSED", "Unknown", "", "SEE LICENSE IN x", "MIT AND GPL-2.0"]) assert.ok(!licenseOk(bad), bad);
});

test("noticesFindings on the planted fixtures", () => {
  const f = (n) => noticesFindings(join(BAD, n), ROOT);
  assert.deepEqual(codes(f("notices-gpl")), ["NOTICES_LICENSE"]);
  assert.deepEqual(codes(f("notices-unlisted")), ["NOTICES_INCOMPLETE"]);
  assert.ok(f("notices-unlisted").some((x) => x.detail.startsWith("another-bundled-lib")));
  assert.ok(f("notices-transitive").some((x) => x.code === "NOTICES_INCOMPLETE" && x.detail.startsWith("inner-lib")), "transitive package from the lock file");
  assert.ok(f("notices-map").some((x) => x.code === "NOTICES_INCOMPLETE" && x.detail.startsWith("@scope/sneaky-lib")), "package named in a source map");
  assert.deepEqual(codes(f("notices-nojson")), ["NOTICES_MISSING"]);
  assert.deepEqual(codes(f("no-notices")), ["NOTICES_MISSING"]);
  assert.deepEqual(f("../stub-lens"), []);
});
