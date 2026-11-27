// Static checks of a lens folder, shared by gate.mjs and the unit tests. Pure functions: no browser.
//   cspFindings(policies)      the CSP meta policies of a page -> [{ code, detail }]
//   cspMetas(html)             every <meta http-equiv=Content-Security-Policy> of an HTML text (comments skipped, quotes parsed)
//   noticesFindings(dir, repo) THIRD-PARTY-NOTICES against the build's list of bundled packages -> [{ code, detail }]
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// ---------- CSP ----------
// Every directive is read in full. A source is allowed only if it is 'self', 'none', data:, blob:, or a keyword, nonce or hash
// (quoted). A bare *, a scheme alone (https:), a host, an IP, a port or a path allows a request that leaves the page: CSP_WEAK.
const KEYWORD = /^'(self|none|unsafe-inline|unsafe-eval|wasm-unsafe-eval|unsafe-hashes|strict-dynamic|report-sample|inline-speculation-rules|nonce-[A-Za-z0-9+/_=-]+|(sha256|sha384|sha512)-[A-Za-z0-9+/_=-]+)'$/i;
const NO_SOURCE_LIST = new Set(["sandbox", "upgrade-insecure-requests", "block-all-mixed-content", "require-trusted-types-for", "trusted-types", "plugin-types", "report-to"]);

export function parseCsp(text) {
  const out = [];
  for (const part of String(text).split(";")) {
    const tok = part.trim().split(/\s+/).filter(Boolean);
    if (tok.length) out.push({ name: tok[0].toLowerCase(), sources: tok.slice(1) });
  }
  return out;
}
const sourceOk = (s) => KEYWORD.test(s) || /^(data|blob):$/i.test(s);

// policies: the content of each CSP meta in effect. At least one needs default-src and one needs form-action.
export function cspFindings(policies) {
  const found = [];
  if (!policies.length) return [{ code: "CSP_MISSING", detail: "no Content-Security-Policy meta tag in index.html" }];
  const names = new Set();
  for (const text of policies) {
    for (const d of parseCsp(text)) {
      names.add(d.name);
      if (NO_SOURCE_LIST.has(d.name)) continue;
      for (const s of d.sources) if (!sourceOk(s)) found.push({ code: "CSP_WEAK", detail: `${d.name} allows ${s}` });
    }
  }
  if (!names.has("default-src")) found.push({ code: "CSP_WEAK", detail: "no default-src" });
  if (!names.has("form-action")) found.push({ code: "CSP_WEAK", detail: "no form-action (a form could post anywhere; use form-action 'none')" });
  return found;
}

// The CSP metas of an HTML text. Comments are removed; attribute values are read with their quotes.
export function cspMetas(html) {
  const text = String(html).replace(/<!--[\s\S]*?-->/g, "");
  const out = [];
  for (const m of text.matchAll(/<meta\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const attrs = {};
    for (const a of m[1].matchAll(/([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? "";
    if ((attrs["http-equiv"] || "").trim().toLowerCase() === "content-security-policy") out.push(attrs.content || "");
  }
  return out;
}

// ---------- licences and notices ----------
export const ALLOWED_LICENSES = ["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD"];
const ALLOWED = new Set(ALLOWED_LICENSES.map((x) => x.toLowerCase()));
// An SPDX expression: "A OR B" needs one allowed licence, "A AND B" needs all of them.
export function licenseOk(expr) {
  const s = String(expr || "").replace(/[()]/g, " ").trim();
  if (!s) return false;
  return s.split(/\s+OR\s+/i).some((alt) => alt.trim().split(/\s+AND\s+/i).every((x) => ALLOWED.has(x.trim().toLowerCase())));
}

function walk(dir) {
  return readdirSync(dir).flatMap((n) => { const f = join(dir, n); return statSync(f).isDirectory() ? (n === "node_modules" ? [] : walk(f)) : [f]; });
}
const pkgOfPath = (p) => { const m = /node_modules\/((?:@[^/]+\/)?[^/@.][^/]*)\//.exec(p.replace(/\\/g, "/")); return m ? m[1] : null; };

// The production dependency closure of package.json, read from package-lock.json (lockfile v2/v3 "packages").
function lockClosure(pkg, lock) {
  const names = new Set(Object.keys(pkg.dependencies || {}));
  if (!lock || !lock.packages) return names;
  const seen = new Set();
  const resolve = (from, dep) => { // node_modules lookup: nested first, then each parent folder
    let base = from;
    for (;;) {
      const key = (base ? base + "/" : "") + "node_modules/" + dep;
      if (lock.packages[key]) return key;
      if (!base) return null;
      const i = base.lastIndexOf("/node_modules/");
      base = i < 0 ? "" : base.slice(0, i);
    }
  };
  const visit = (key) => {
    if (seen.has(key)) return; seen.add(key);
    names.add(key.replace(/^.*node_modules\//, ""));
    for (const d of Object.keys(lock.packages[key].dependencies || {})) { const k = resolve(key, d); if (k) visit(k); else names.add(d); }
  };
  for (const d of Object.keys(pkg.dependencies || {})) { const k = resolve("", d); if (k) visit(k); }
  return names;
}

// dir: the lens folder (the one with index.html). The build must write dir/third-party.json, a list of
// { name, version, license } of every package in the bundle (transitive too), next to THIRD-PARTY-NOTICES.
export function noticesFindings(dir, repo = dir) {
  const found = [];
  const notices = join(dir, "THIRD-PARTY-NOTICES"), list = join(dir, "third-party.json");
  if (!existsSync(notices)) return [{ code: "NOTICES_MISSING", detail: "no THIRD-PARTY-NOTICES in " + relative(repo, dir) }];
  const text = readFileSync(notices, "utf8");
  if (!existsSync(list)) return [{ code: "NOTICES_MISSING", detail: "no third-party.json in " + relative(repo, dir) + ": the build must list every bundled package (name, version, license)" }];
  let pkgs;
  try { pkgs = JSON.parse(readFileSync(list, "utf8")); } catch (e) { return [{ code: "NOTICES_MISSING", detail: "third-party.json is not JSON: " + e.message }]; }
  if (!Array.isArray(pkgs) || pkgs.some((p) => !p || typeof p.name !== "string" || typeof p.version !== "string" || typeof p.license !== "string"))
    return [{ code: "NOTICES_MISSING", detail: "third-party.json must be a list of { name, version, license } strings" }];
  const have = new Set(pkgs.map((p) => p.name));
  // 1. Every shipped package: an allowed licence, and a line "<name> <version>" in THIRD-PARTY-NOTICES.
  for (const p of pkgs) {
    if (!licenseOk(p.license)) found.push({ code: "NOTICES_LICENSE", detail: `${p.name} ${p.version} has licence "${p.license}" (allowed: ${ALLOWED_LICENSES.join(", ")})` });
    if (!text.includes(`${p.name} ${p.version}`)) found.push({ code: "NOTICES_INCOMPLETE", detail: `${p.name} ${p.version} ships but is not in THIRD-PARTY-NOTICES` });
  }
  // 2. A copyleft licence named anywhere in the notices fails, whatever the list says.
  const cl = /\b(A?GPL|LGPL)[-\w.]*/i.exec(text);
  if (cl) found.push({ code: "NOTICES_LICENSE", detail: `THIRD-PARTY-NOTICES names a copyleft licence: ${cl[0]}` });
  // 3. The list must not hide what the folder shows: the production closure of the package, and any package a source map
  //    or a bundle file names under node_modules/.
  const pj = [join(dir, "package.json"), join(dir, "..", "package.json")].find(existsSync);
  if (pj) {
    const lk = join(pj, "..", "package-lock.json");
    for (const n of lockClosure(JSON.parse(readFileSync(pj, "utf8")), existsSync(lk) ? JSON.parse(readFileSync(lk, "utf8")) : null))
      if (!have.has(n)) found.push({ code: "NOTICES_INCOMPLETE", detail: `${n} is in the dependency closure of ${relative(repo, pj)} but not in third-party.json` });
  }
  const seen = new Set();
  for (const f of walk(dir)) {
    if (/\.map$/i.test(f)) {
      let m = null; try { m = JSON.parse(readFileSync(f, "utf8")); } catch { continue; }
      for (const s of m.sources || []) { const n = pkgOfPath(String(s) + "/"); if (n) seen.add(n); }
    } else if (/\.(m?js|cjs)$/i.test(f)) {
      for (const m of readFileSync(f, "utf8").matchAll(/node_modules\/((?:@[^/\s"'`]+\/)?[^/\s"'`.@][^/\s"'`]*)\//g)) seen.add(m[1]);
    }
  }
  for (const n of seen) if (!have.has(n)) found.push({ code: "NOTICES_INCOMPLETE", detail: `${n} appears under node_modules/ in the built files but not in third-party.json` });
  return found;
}
