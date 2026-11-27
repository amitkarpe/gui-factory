// Accessibility engine plug-in: axe-core (MPL-2.0, a test tool that never ships; see #7 Decisions log).
// Contract for any engine: export `name` and `scan(page)` -> [{id, impact, nodes, help}], where impact
// "serious" or "critical" fails the gate. Swap engines with `node gate.mjs --a11y <file name>`.
import { AxeBuilder } from "@axe-core/playwright";

export const name = "axe-core";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function scan(page) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, target: v.nodes.slice(0, 3).map((n) => String(n.target)) }));
}
