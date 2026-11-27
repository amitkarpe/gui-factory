<script lang="ts">
  // The X-ray panel: 4 depths for what you clicked, or for the story's current step when you clicked nothing.
  import type { Layout } from "./layout";
  let { S, L, t, idx, depth, sel, seen, touches, proven, onseek, ondepth, onfollow, onclose }: {
    S: any; L: Layout; t: number; idx: number; depth: number; sel: string | null; seen: Set<string>; touches: Record<string, number>; proven: boolean;
    onseek: (t: number) => void; ondepth: (n: number) => void; onfollow: () => void; onclose: () => void;
  } = $props();

  const NAMES = ["Story", "Connections", "Parts", "Why it matters"];
  const HINTS = ["Who did what", "Where it runs and how it is wired", "What inside was touched", "Why it matters and how to fix it"];
  const beats: any[] = $derived(S.beats);
  const beat = $derived(idx >= 0 ? beats[idx] : null);
  const P = $derived(S.places as Record<string, any>);
  const actor = $derived(sel && S.actors[sel] ? sel : !sel && beat ? beat.actor : null);
  // following the story: depth 2 shows where the current actor works, depth 3 and 4 the focus and its parts
  const placeId = $derived(sel && P[sel] ? sel : sel && S.actors[sel]?.place ? S.actors[sel].place : !sel && depth === 2 && actor && P[S.actors[actor]?.place] ? S.actors[actor].place : L.focus.id);
  const place = $derived(P[placeId]);
  const title = $derived(sel ? (S.actors[sel]?.name || P[sel]?.name || sel) : "Following the story");
  const chain = $derived.by(() => { const out: any[] = []; let p = placeId, g = 0; while (p && P[p] && g++ < 16) { out.unshift(P[p]); p = P[p].in; } return out; });
  const net = $derived(chain.find((c) => c.kind === "network"));
  const links = $derived((S.links || []).filter((l: any) => l.a === placeId || l.b === placeId).map((l: any) => ({ ...l, other: P[l.a === placeId ? l.b : l.a]?.name || (l.a === placeId ? l.b : l.a) })));
  const partsOf = $derived(Object.keys(P).filter((id) => P[id].kind === "part" && P[id].in === (P[placeId]?.kind === "part" ? P[placeId].in : placeId)));
  const myBeats = $derived(beats.map((b, i) => ({ b, i })).filter(({ b, i }) => i <= idx && (!actor || b.actor === actor || b.from === actor || b.to === actor)).slice(-6));
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const pathNames = $derived(((S.impact?.path || []) as string[]).map((id) => P[id]?.name || id));
</script>

<aside class="panel" aria-label="X-ray">
  <div class="head">
    <div class="kickrow"><div class="kicker">X-ray</div><button class="link-btn" onclick={onclose} aria-label="Fold the X-ray panel">Fold ›</button></div>
    <div class="tabs" role="group" aria-label="Depth">
      {#each NAMES as n, i}
        <button class="tab" class:on={depth === i + 1} aria-pressed={depth === i + 1} onclick={() => ondepth(i + 1)} data-depth={i + 1}>
          <span class="num">{i + 1}</span>{n}
        </button>
      {/each}
    </div>
    <div class="subject">
      <h2>{title}</h2>
      {#if sel}<button class="link-btn" onclick={onfollow}>Follow the story</button>{/if}
    </div>
    <p class="hint">{HINTS[depth - 1]}</p>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex: a scrolling region must take keyboard focus -->
  <div class="body" tabindex="0" role="region" aria-label="{NAMES[depth - 1]} details">
    {#if depth === 1}
      {#if actor && S.actors[actor]}
        <p class="lead"><b>{S.actors[actor].name}</b>: {S.actors[actor].role}.</p>
        {#if S.actors[actor].about}<p>{S.actors[actor].about}</p>{/if}
      {:else if place}
        <p class="lead"><b>{place.name}</b>{place.note ? ": " + place.note : ""}</p>
      {/if}
      <h3>{sel ? "Its steps so far" : "Steps so far"}</h3>
      <ol class="steps">
        {#each myBeats as { b, i } (b.id)}
          <li class:cur={i === idx}>
            <button onclick={() => onseek(b.t)}><span class="tm">{fmt(b.t)}</span><span class="st">{b.title}</span></button>
          </li>
        {:else}
          <li class="empty">Nothing yet.</li>
        {/each}
      </ol>
    {:else if depth === 2}
      <div class="crumbs" aria-label="Where">
        {#each chain as c, i}<span>{c.name}</span>{#if i < chain.length - 1}<span class="sep" aria-hidden="true">›</span>{/if}{/each}
      </div>
      <dl class="facts">
        {#if place?.ip}<dt>Address</dt><dd>{place.ip}</dd>{/if}
        {#if place?.port != null}<dt>Port</dt><dd>{place.port}</dd>{/if}
        {#if place?.service}<dt>Service</dt><dd>{place.service}</dd>{/if}
        {#if place?.software}<dt>Software</dt><dd>{place.software}</dd>{/if}
        {#if net}<dt>Network</dt><dd>{net.name}{net.cidr ? " (" + net.cidr + ")" : ""}</dd>{/if}
      </dl>
      {#if place?.note}<p>{place.note}</p>{/if}
      {#if links.length}
        <h3>Connections</h3>
        <ul class="links">
          {#each links as l, i (i)}<li class:blocked={l.blocked}><b>{l.other}</b>: {l.label}{l.blocked ? " (no direct line)" : ""}</li>{/each}
        </ul>
      {/if}
    {:else if depth === 3}
      {#if partsOf.length}
        <ul class="parts">
          {#each partsOf as id (id)}
            {@const p = P[id]}
            {@const s = seen.has(id)}
            <li class:fog={!s} class:hot={proven && (p.hit === "entry" || p.hit === "path")}>
              <div class="pn"><b>{p.name}</b><span class="ps">{!s ? (proven && S.impact?.untested ? S.impact.untested : "not looked at yet") : "touched " + (touches[id] || 0) + "×" + (p.hit === "entry" ? " · way in" : p.hit === "path" ? " · on the path" : "")}</span></div>
              {#if p.note}<div class="note">{p.note}</div>{/if}
            </li>
          {/each}
        </ul>
        {#if S.impact?.note}<p class="small">{S.impact.note}</p>{/if}
      {:else}
        <p>{place?.name || "This place"} has no parts listed in the story.</p>
      {/if}
    {:else}
      {#if beat}<h3>Why this step</h3><p class="lead">{beat.why}</p>{/if}
      {#if place?.why || place?.about}<h3>About {place.name}</h3><p>{place.why || place.about}</p>{/if}
      {#if S.impact}
        <h3>How far it could reach</h3>
        <dl class="facts">
          <dt>Way in</dt><dd>{S.impact.entry}</dd>
          {#if pathNames.length}<dt>Path</dt><dd>{pathNames.join(" → ")}</dd>{/if}
          {#if S.impact.reach?.length}<dt>Could reach</dt><dd><ul>{#each S.impact.reach as r}<li>{r}</li>{/each}</ul></dd>{/if}
          <dt>Stops at</dt><dd>{S.impact.limit}</dd>
          {#if S.impact.undo}<dt>Way back</dt><dd>{S.impact.undo}</dd>{/if}
        </dl>
      {/if}
      {#if S.lesson?.matters}<h3>Why it matters</h3><p>{S.lesson.matters}</p>{/if}
      {#if S.lesson?.fix}<h3>The fix</h3><p>{S.lesson.fix.text}</p>{/if}
    {/if}
  </div>
</aside>

<style>
  .panel { display: flex; flex-direction: column; background: var(--surface); border-left: 1px solid var(--line); min-height: 0; }
  .head { padding: 16px 20px 8px; border-bottom: 1px solid var(--line); }
  .kickrow { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
  .kicker { font-size: 12px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: var(--accent-ink); }
  .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .tab { display: flex; align-items: center; gap: 8px; font: 600 13px var(--font); padding: 8px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--paper); color: var(--ink); cursor: pointer; text-align: left; min-height: 36px; }
  .tab .num { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 6px; background: var(--chip); font-weight: 800; font-size: 12px; }
  .tab.on { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
  .tab.on .num { background: rgba(255, 255, 255, 0.22); }
  .subject { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-top: 14px; }
  h2 { font-size: 18px; margin: 0; color: var(--ink); }
  .hint { font-size: 13px; color: var(--muted); margin: 4px 0 4px; }
  .link-btn { font: 600 13px var(--font); color: var(--accent-ink); background: none; border: 0; cursor: pointer; padding: 4px 0; min-height: 24px; text-decoration: underline; }
  .body { padding: 12px 20px 16px; overflow: auto; font-size: 14px; line-height: 1.5; color: var(--ink); }
  .body p { margin: 0 0 10px; }
  .lead { font-size: 15px; }
  h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); margin: 14px 0 6px; }
  .steps { list-style: none; padding: 0; margin: 0; }
  .steps li button { width: 100%; display: flex; gap: 10px; align-items: baseline; font: 500 14px var(--font); color: var(--ink); background: none; border: 0; border-radius: 8px; padding: 6px 8px; cursor: pointer; text-align: left; min-height: 32px; }
  .steps li button:hover { background: var(--paper); }
  .steps li.cur button { background: var(--accent-soft); font-weight: 700; }
  .tm { font-variant-numeric: tabular-nums; color: var(--muted); font-size: 13px; min-width: 34px; }
  .empty { color: var(--muted); }
  .crumbs { display: flex; flex-wrap: wrap; gap: 6px; font-size: 13px; color: var(--muted); margin-bottom: 10px; }
  .crumbs span:last-child { color: var(--ink); font-weight: 700; }
  .facts { display: grid; grid-template-columns: 96px 1fr; gap: 6px 12px; margin: 0 0 10px; }
  .facts dt { color: var(--muted); font-size: 13px; }
  .facts dd { margin: 0; font-weight: 600; }
  .facts ul { margin: 0; padding-left: 18px; font-weight: 500; }
  .links { padding-left: 18px; margin: 0; }
  .links li.blocked { color: var(--proof-ink); }
  .parts { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
  .parts li { border: 1px solid var(--line); border-radius: 10px; padding: 6px 10px; }
  .parts li.fog { border-style: dashed; color: var(--muted); }
  .parts li.hot { border-color: var(--proof); background: var(--proof-soft); }
  .pn { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
  .note { font-size: 13px; color: var(--muted); }
  .ps { font-size: 13px; color: var(--muted); white-space: nowrap; }
  .hot .ps { color: var(--proof-ink); font-weight: 600; }
  .small { font-size: 13px; color: var(--muted); margin-top: 10px; }
</style>
