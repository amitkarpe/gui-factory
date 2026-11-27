// Depth 4: why it matters and how it is fixed. Plus the end card. Missing story parts hide their panel.
import type { World } from "./model";
import { totals } from "./contract";
import { fmt } from "./model";
import { h, toggle } from "./dom";

export function outcomeCard(world: World, extra?: HTMLElement | null) {
  const { story } = world;
  const o = story.outcome;
  const c = { requests: totals(story).requests, findTime: world.finding ? world.finding.t : null };
  const nums: HTMLElement[] = [];
  for (const p of o?.points || []) {
    let v: string | null = p.value ?? null;
    if (p.count === "requests") v = String(c.requests);
    if (p.count === "findTime") v = c.findTime != null ? fmt(c.findTime) : null;
    if (v == null) continue;
    nums.push(h("li", { class: "num" }, h("b", { "data-wow": "total" }, v), h("span", {}, p.label)));
  }
  if (!nums.length) {
    nums.push(h("li", { class: "num" }, h("b", { "data-wow": "total" }, String(story.beats.length)), h("span", {}, "steps in this story")));
    nums.push(h("li", { class: "num" }, h("b", { "data-wow": "total" }, String(c.requests)), h("span", {}, "requests")));
  }
  return h("section", { class: "card outcome", "aria-label": "Result" },
    h("p", { class: "kicker" }, "Result"),
    h("h2", { class: "o-head" }, o?.headline || (world.finding ? world.finding.title : "Run complete"),
      story.subject?.severity && world.finding ? h("span", { class: "sev" }, story.subject.severity) : null),
    h("ul", { class: "nums" }, ...nums),
    o?.next ? h("p", { class: "o-next" }, /^your turn/i.test(o.next) ? null : h("b", {}, "Your turn. "), o.next) : null,
    extra || null);
}

export function buildWhy(world: World, root: HTMLElement) {
  const { story, places } = world;
  const lesson = story.lesson || null;
  const fix = lesson?.fix || null;
  const impact = story.impact || null;
  root.replaceChildren();

  const left = h("div", { class: "why-main" });
  left.append(h("p", { class: "kicker" }, "Why it matters"));
  left.append(h("p", { class: "matters" }, lesson?.matters || story.goal));

  let chainEls: HTMLElement[] = [];
  let beforeNote: HTMLElement | null = null, afterNote: HTMLElement | null = null, cutAt = -1;
  if (fix) {
    const chain: string[] = fix.chain || [];
    const gateName = world.gate ? places[world.gate].name : null;
    cutAt = gateName ? chain.indexOf(gateName) : -1;
    const row = h("ol", { class: "fix-chain", "aria-label": "The path, step by step" });
    chainEls = chain.map((c, i) => { const li = h("li", { class: "fc-step" + (i === cutAt ? " fc-gate" : "") }, c); row.append(li); return li; });
    beforeNote = fix.beforeNote ? h("p", { class: "fix-note before" }, h("b", {}, "Without the fix: "), fix.beforeNote) : null;
    afterNote = fix.afterNote ? h("p", { class: "fix-note after" }, h("b", {}, "With the fix: "), fix.afterNote) : null;
    left.append(h("section", { class: "card fix-card" },
      h("h3", {}, "The fix"),
      h("p", {}, fix.text),
      chain.length ? row : null, beforeNote, afterNote,
      fix.steps?.length ? h("ol", { class: "steps" }, ...fix.steps.map((x: string) => h("li", {}, x))) : null));
  } else if (impact) {
    left.append(h("section", { class: "card fix-card" },
      h("h3", {}, "What it touched"),
      h("p", {}, h("b", {}, "Way in: "), impact.entry),
      impact.reach?.length ? h("ul", { class: "steps" }, ...impact.reach.map((x: string) => h("li", {}, x))) : null,
      h("p", {}, h("b", {}, "Limit: "), impact.limit),
      impact.undo ? h("p", {}, h("b", {}, "Way back: "), impact.undo) : null));
  }
  const right = h("div", { class: "why-side" }, outcomeCard(world));
  if (lesson?.defences?.length) right.append(h("section", { class: "card" }, h("h3", {}, "Layers of defence"), h("ul", { class: "steps" }, ...lesson.defences.map((x: string) => h("li", {}, x)))));
  root.append(left, right);

  function update(fixOn: boolean) {
    toggle(root, "fixed", fixOn);
    chainEls.forEach((el, i) => toggle(el, "cut", fixOn && cutAt >= 0 && i > cutAt));
    if (beforeNote) toggle(beforeNote, "dim", fixOn);
    if (afterNote) toggle(afterNote, "dim", !fixOn);
  }
  return { update };
}
