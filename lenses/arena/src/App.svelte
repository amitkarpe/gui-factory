<script lang="ts">
  import { onMount } from "svelte";
  import Arena from "./Arena.svelte";
  import Panel from "./Panel.svelte";
  import { layout, H, RING_R, WALL_R } from "./layout";
  import { scene, timings } from "./scene";
  import { momentDraw, restCam, fitCam, climaxAhead, sm } from "./moment";
  // The shared blocks (bundled at build): the strict story loader, stateAt, and the one player clock.
  // @ts-ignore
  import { loadStory, storyPathFrom, stateAt, totals, momentRate, FOUND, RESCUE } from "../../../blocks/story/index.mjs";
  // @ts-ignore
  import { createPlayer } from "../../../blocks/player/player.mjs";
  // @ts-ignore
  import { mountControls } from "../../../blocks/player/controls.mjs";
  // @ts-ignore
  import { exposeLens, prefersCalm } from "../../../blocks/player/lens.mjs";

  let S: any = $state(null), err = $state(""), t = $state(0), playing = $state(false), speed = $state(1);
  let depth = $state(1), sel: string | null = $state(null), fix = $state(false), endClosed = $state(false);
  let calm = $state(prefersCalm()), dark = $state(false), ctrlEl: HTMLElement | undefined = $state();
  // the X-ray panel starts folded so the ring gets the whole stage; it opens on a click, or when a depth or a part is chosen
  let panelOpen = $state(false), cw = $state(1440), ch = $state(612);
  // presentation clock: real seconds, running only while the story plays and calm is off (so a paused screen is still).
  // All ambient motion and the result counters' count-up read it, never the story clock.
  let pt = $state(0), cu = $state(0), fz: number | null = $state(null);
  // stage first: while the story plays, the chrome folds to a thin bar; it comes back on hover, pause, keyboard focus or a key press
  let poke = $state(false), focusIn = $state(false), pokeTimer = 0;
  let P: any = null, lens: any = null;
  const CAP = 148; // the caption block under the stage, in px: the stage is everything above it

  const mapW = $derived(ch > 0 && cw > 0 ? Math.max(1040, Math.min(1500, Math.round((H * cw) / ch))) : 1040);
  const L = $derived(S ? layout(S, mapW) : null);
  const T = $derived(S ? timings(S) : []);
  const st = $derived(S ? stateAt(S, t) : null);
  const sc = $derived(S && L ? scene(S, L, T, t, { calm, fix, pt: calm ? 0 : pt }) : null);
  const hasClimax = $derived(!!S && S.beats.some((b: any) => b.moment && b.moment.type === "climax"));
  const folded = $derived(playing && !poke && !focusIn);
  // the moment (kit: momentAt) and the camera: a slow drift at rest, the moment's push-in / punch-in / pull-out inside it
  const mo = $derived(S && L && st ? momentDraw(S, L, t, { calm, fix, pt, freezeP: fz, stepR: RING_R + 20, reqs: st.requests }, H) : null);
  const cam = $derived.by(() => {
    if (!S || !L) return { z: 1, cx: 0, cy: 0, tilt: 0 };
    if (panelOpen) return { z: 1, cx: L.W / 2, cy: H / 2, tilt: 0 }; // Explore: the map holds still beside the panel
    const r0 = restCam(S, L, t, { calm, pt: calm ? 0 : pt }, H);
    const fit = (c: any, top: number, bot = 8) => fitCam(L, c, { cw, ch, ms }, top, bot);
    // A climax's zoom is relative to the biggest ring that fits under the safe band (1.0 = the end of the push-in): the ring grows 15% over the
    // anticipation, pulls back 10% at the reveal and a little more in the aftermath. Before the anticipation the camera eases from the rest to the smaller
    // starting ring (PRE), so the push-in starts settled. A found / rescue moment eases its camera in over its impact: no cut.
    const zRef = fit({ z: 9, cx: L.W / 2, cy: H / 2, tilt: 0 }, 56, 8 + 10).z;
    // The rest zoom of a story with a climax is the size the push-in starts from, so the whole 15% shows on the frame (not 15% on top of a bigger rest).
    const r = hasClimax && !calm && !fix ? { ...r0, z: r0.z * zRef / 1.15 } : r0;
    // a rescue is a calm fix: the camera keeps where it looks and only leans in a little (no swing back to the middle of the map)
    const goal = (d: any) => { const c = d.cam; return d.type === "climax" ? { ...c, z: zRef * (c.z / 1.15) } : d.tone === "ok" ? { ...c, z: r.z * c.z, cx: r.cx, cy: r.cy } : { ...c, z: r.z * c.z }; };
    const mix2 = (g: any, k: number) => ({ z: r.z + (g.z - r.z) * k, cx: r.cx + (g.cx - r.cx) * k, cy: r.cy + (g.cy - r.cy) * k, tilt: g.tilt * k });
    if (!mo) {
      const ah = !calm && !fix ? climaxAhead(S, t) : null;
      if (!ah) return fit(r, 56);
      const d0 = momentDraw(S, L, ah.ta + 1e-4, { calm, fix, pt, freezeP: null, stepR: RING_R + 20, reqs: st!.requests }, H);
      return d0 ? fit(mix2(goal(d0), ah.k), 56 + 36 * sm(d0.titleO), 8 + 10 * sm(ah.k)) : fit(r, 56);
    }
    const climax = mo.type === "climax", live = climax && mo.phase !== "aftermath";
    // found / rescue: the camera eases in over 0.9 story s from the beat (the impact is only 0.15 s for a find), never a cut
    const W = !climax && mo.tone === "ok" ? RESCUE : FOUND, el = mo.phase === "impact" ? mo.p * W.impact : W.impact + mo.p * W.reveal;
    // the replay ("what if it was fixed?") and Calm ease in at the anticipation start; a normal play already eased in (PRE)
    const k = live ? (calm || fix ? sm(mo.k) : 1) : sm(climax ? mo.k : Math.min(mo.k, sm(el / 0.9)));
    const c = mix2(goal(mo), k);
    // the whole wall stays in the stage, under a 56 px safe band (the thin bar); while a title shows the band is deeper, so the title has clear space above the ring
    return fit(c, 56 + 36 * sm(mo.titleO), 8 + (c.tilt > 0.5 ? 10 : 0));
  });
  const ms = $derived(L ? Math.min(cw / L.W, ch / H) : 1);
  const camCss = $derived.by(() => {
    if (!L) return "";
    const ms = Math.min(cw / L.W, ch / H), ox = (cw - L.W * ms) / 2, oy = (ch - H * ms) / 2;
    const sx = ox + cam.cx * ms, sy = oy + cam.cy * ms;
    return `transform:translate(${(cw / 2).toFixed(1)}px,${(ch / 2).toFixed(1)}px) perspective(1800px) rotateX(${cam.tilt.toFixed(2)}deg) scale(${cam.z.toFixed(4)}) translate(${(-sx).toFixed(1)}px,${(-sy).toFixed(1)}px)`;
  });
  // where the title goes: centred over the ring, its bottom edge 40 px inside the wall's top, never under the 48 px safe band at the top of the stage (screen px)
  const titleFs = $derived(Math.max(28, Math.min(48, cw * 0.033)));
  const titleAt = $derived.by(() => {
    if (!L) return { x: 0, y: 0 };
    const R = L.wall ? WALL_R : RING_R + 30, X = cw / 2 + cam.z * ms * (L.focus.x - cam.cx), Wt = ch / 2 + cam.z * ms * (L.focus.y - cam.cy) - R * cam.z * ms;
    const half = Math.min(cw / 2 - 8, (Math.min(26, (mo?.title || "").length) * 0.55 * titleFs + 112) / 2);
    return { x: Math.max(half, Math.min(cw - half, X)), y: Math.max(Wt + 40, 52 + titleFs * 1.05 + 26) };
  });
  const words = (x: string, n: number) => { const w = (x || "").split(/\s+/).filter(Boolean); return w.length > n ? w.slice(0, n).join(" ") : w.join(" "); };
  // the full header folds to the thin bar while the title shows, so it never covers the title (also when paused or on hover)
  const titleOn = $derived(!!mo && mo.titleO > 0.01 && !!mo.title);
  const hudOpen = $derived(!folded && !titleOn);
  const toneCss = $derived(mo ? (mo.tone === "ok" ? "var(--ok)" : mo.tone === "found" ? "var(--scope)" : mo.tone === "cause" ? "var(--accent)" : "var(--proof)") : "var(--proof)");
  const flash = $derived(!mo || calm ? 0 : mo.flash);
  const progress = $derived(S ? Math.max(0, Math.min(1, t / (S.duration || 1))) : 0);
  const stage = $derived(S && st ? S.stages.find((s: any) => s.id === st.stage) : null);
  const stageI = $derived(S && stage ? S.stages.indexOf(stage) : 0);
  const beat = $derived(S && st && st.index >= 0 ? S.beats[st.index] : null);
  const fBeat = $derived(S ? S.beats.find((b: any) => b.finding === true) || null : null);
  const dBeat = $derived(S ? S.beats.find((b: any) => b.type === "done") || null : null);
  const fGap = $derived.by(() => { if (!S || !fBeat) return 0; const i = S.beats.indexOf(fBeat); return (i + 1 < S.beats.length ? S.beats[i + 1].t : S.duration) - fBeat.t; });
  // the finding card springs in with the strike (a function of story time, so it is still when paused)
  const fu = $derived(fBeat && sc?.strike ? sc.strike.u : 1);
  const pop = $derived(calm ? 1 : fu >= 1 ? 1 : 0.72 + 0.4 * (1 - Math.pow(1 - Math.min(1, fu / 0.35), 3)) - 0.12 * Math.min(1, Math.max(0, (fu - 0.35) / 0.3)));
  const fState = $derived(!fBeat || t < fBeat.t || (hasClimax && !fix) ? "none" : t < fBeat.t + fGap ? "big" : "dock");
  const tot = $derived(S ? totals(S) : null);
  const endAt = $derived(dBeat ? dBeat.t : S && S.outcome ? S.duration : Infinity); // no done beat: the result opens at the duration
  const ended = $derived(!!S && t >= endAt && !endClosed);
  const totalFindings = $derived(tot ? tot.findings : 0);
  // the result's numbers count up on the presentation clock, so a paused seek to the end still shows the real counts
  const count = (n: number) => (calm ? n : Math.round(n * cu));
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const actorName = (id: string) => S?.actors[id]?.name || id;
  const sev = $derived(fBeat?.severity || S?.subject?.severity || "");
  const gateName = $derived.by(() => { const g = S?.lesson?.fix?.gate; return (g && S.places[g]?.name) || (S?.impact?.entry ?? "the way in"); });

  // R14: the map's labels are SVG text, which has no CSS box, so they are measured here and handed to the gate
  // through __lens.labels() as measured boxes. While the result card is open the map is a dimmed backdrop.
  function labelBoxes() {
    const out: { x: number; y: number; w: number; h: number; text: string }[] = [];
    for (const el of document.querySelectorAll<SVGTextElement>("svg.arena:not(.dimmed) [data-label]")) {
      const text = (el.textContent || "").trim(), r = el.getBoundingClientRect();
      if (text && r.width > 0 && r.height > 0) out.push({ x: r.x, y: r.y, w: r.width, h: r.height, text });
    }
    return out;
  }

  function setTheme(d: boolean) {
    dark = d; document.documentElement.dataset.theme = d ? "dark" : "light";
    try { localStorage.setItem("arena-theme", d ? "dark" : "light"); } catch {}
  }
  function seek(x: number) { P?.seek(x); endClosed = false; }
  $effect(() => {
    if (!playing || calm) return;
    let raf = 0, last = 0;
    // story time slows around the climax and stands still in its freeze frame; the ambient clock follows it
    const f = (ts: number) => { if (last) pt += Math.min(0.1, (ts - last) / 1000) * (fz != null ? 0 : S ? momentRate(S, t) : 1); last = ts; raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  });
  $effect(() => {
    if (!ended) { cu = 0; return; }
    if (calm) { cu = 1; return; }
    cu = 0;
    let raf = 0, t0 = 0;
    const f = (ts: number) => { if (!t0) t0 = ts; cu = Math.min(1, (ts - t0) / 700); if (cu < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  });
  let mounted = false;
  $effect(() => { if (ctrlEl && S && P && !mounted) { mounted = true; mountControls(ctrlEl, P); } });
  function toggle() { P?.toggle(); }
  function wake() { poke = true; clearTimeout(pokeTimer); pokeTimer = window.setTimeout(() => (poke = false), 2500); }
  function onFocusIn(e: FocusEvent) { try { focusIn = (e.target as HTMLElement).matches(":focus-visible"); } catch { focusIn = true; } }
  function setSpeed(x: number) { speed = x; P?.setSpeed(x); }
  function setDepth(n: number) { if (lens) lens.setDepth(n); else depth = n; if (n > 1) panelOpen = true; }
  function setCalm(on: boolean) { if (lens) lens.setCalm(on); else calm = on; }

  onMount(() => {
    try { if (localStorage.getItem("arena-theme") === "dark") setTheme(true); else setTheme(false); } catch { setTheme(false); }
    let path = "/stories/demo-1.story.js";
    try { path = storyPathFrom(location.search); } catch (e: any) { err = String(e.message || e); return; }
    loadStory(path).then((story: any) => {
      S = story;
      P = createPlayer(story, { speed: 1 });
      P.on("tick", (x: number) => { t = x; fz = P.freezeP; }).on("play", () => (playing = true)).on("pause", () => (playing = false)).on("speed", (x: number) => (speed = x));
      lens = (exposeLens as any)(P, { onDepth: (n: number) => { depth = n; if (n > 1) panelOpen = true; }, onCalm: (on: boolean) => (calm = on), calm, labels: labelBoxes });
      t = P.t;
      if (!calm) P.play();
    }).catch((e: any) => (err = String(e.message || e)));
    // the shared controls own Space, arrows, Home and End; Esc goes back to depth 1 at the same moment
    const key = (e: KeyboardEvent) => { wake(); if (e.key === "Escape") { setDepth(1); sel = null; panelOpen = false; } };
    addEventListener("keydown", key); addEventListener("pointermove", wake);
    return () => { removeEventListener("keydown", key); removeEventListener("pointermove", wake); clearTimeout(pokeTimer); };
  });
</script>

{#if err}
  <main class="error"><h1>Live Arena</h1><p>This story could not be opened: {err}</p></main>
{:else if S && L && st && sc}
  <div class="app" style="--tone:{toneCss};--cap:{CAP}px" onfocusin={onFocusIn} onfocusout={() => (focusIn = false)}>
    <section class="stage" class:open={panelOpen}>
      <div class="arena-wrap" bind:clientWidth={cw} bind:clientHeight={ch}>
        <div class="cam" data-wow="stage" style={camCss}>
          <Arena {S} {L} {sc} {t} pt={calm ? 0 : pt} {fz} {depth} {calm} {fix} {dark} {sel} {mo} dimmed={ended} onselect={(id) => { sel = id; panelOpen = true; if (depth === 1) depth = 2; }} />
        </div>
        {#if flash > 0}<div class="flash" aria-hidden="true" style="opacity:{(flash * 0.6).toFixed(3)}"></div>{/if}
        {#if mo && mo.titleO > 0.01 && mo.title}
          <div class="scrim" data-moment-title class:ok={mo.tone === "ok"} class:found={mo.tone === "found"} aria-hidden="true" style="opacity:{mo.titleO.toFixed(3)};left:{titleAt.x.toFixed(0)}px;top:{titleAt.y.toFixed(0)}px"><h2 style="font-size:{titleFs.toFixed(1)}px">{words(mo.title, 3)}</h2></div>
        {/if}

        <!-- the thin top bar: the phase and the counters while the story plays; the full header when paused or on hover / focus -->
        <header class="hud" class:open={hudOpen}>
          <svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.5" /></svg>
          {#if hudOpen}<span class="hname">Live Arena · {S.title}</span>{/if}
          <ol class="phases" aria-label="Phases">
            {#each S.stages as s, i (s.id)}
              <li class:done={i < stageI} class:cur={i === stageI} aria-current={i === stageI ? "step" : undefined}>
                <span class="pn">{i + 1}</span><span data-wow={i === stageI ? "phase" : undefined} data-stage={s.id}>{s.name}</span>
              </li>
            {/each}
          </ol>
          <div class="counters" aria-label="Counters">
            <div class="ctr"><span class="k">Step</span><span class="v" data-wow="total">{st.index + 1}<small>/{S.beats.length}</small></span></div>
            <div class="ctr"><span class="k">Requests</span>{#key st.requests}<span class="v pop" class:still={calm || st.requests === 0}>{st.requests}</span>{/key}</div>
            {#if totalFindings}<div class="ctr" class:hot={st.findings > 0}><span class="k">Findings</span>{#key st.findings}<span class="v pop" class:still={calm || st.findings === 0}>{st.findings}</span>{/key}</div>{/if}
          </div>
        </header>

        {#if fState !== "none" && fBeat}
          <div class="finding" class:big={fState === "big"} class:fixed={fix} data-wow={fState === "big" ? "signature" : "finding"} role="status"
            style={fState === "big" ? `left:${((L.focus.x / L.W) * 100).toFixed(2)}%;--pop:${pop}` : ""}>
            {#if fix}
              <div class="f-kick ok">What if it was fixed{S.lesson.fix.after ? " · " + S.lesson.fix.after : ""}</div>
              <div class="f-title">Stopped at {gateName}</div>
              <div class="f-sub">{S.lesson.fix.afterNote || S.lesson.fix.text}</div>
            {:else}
              <div class="f-kick">{sev ? sev + " · " : ""}finding</div>
              <div class="f-title">{fBeat.title}</div>
              {#if S.subject?.label || S.subject?.ref}<div class="f-sub">{[S.subject.label, S.subject.ref].filter(Boolean).join(" · ")}</div>{/if}
            {/if}
          </div>
        {/if}
        {#if ended}
          <div class="endcard" role="dialog" aria-label="Result" data-wow="end">
            <button class="x" aria-label="Close the result" onclick={() => (endClosed = true)}>×</button>
            <div class="e-kick">Result</div>
            <h2>{S.outcome?.headline || dBeat?.title || "Run finished"}</h2>
            <div class="nums">
              <div><b>{count(st.requests)}</b><span>requests</span></div>
              {#if totalFindings}<div class="hot"><b>{count(st.findings)}</b><span>{st.findings === 1 ? "finding" : "findings"}</span></div>{/if}
              {#if fBeat}<div><b>{fmt(fBeat.t)}</b><span>found at</span></div>{/if}
              <div><b>{count(st.index + 1)}</b><span>steps</span></div>
            </div>
            {#if S.outcome?.next}<p class="turn"><b>Your turn:</b> {S.outcome.next.replace(/^your turn:\s*/i, "")}</p>{/if}
            <div class="e-actions">
              <button class="primary" onclick={() => { seek(0); P?.play(); }}>Replay</button>
              {#if S.lesson?.fix}<button class="ghost" onclick={() => { fix = true; endClosed = true; seek(fBeat ? fBeat.t : 0); }}>Try the fix</button>{/if}
            </div>
          </div>
        {/if}
      </div>
      {#if panelOpen}
        <Panel {S} {L} {t} idx={st.index} {depth} {sel} seen={sc.seen} touches={sc.touches} proven={sc.proven && !fix}
          onseek={seek} ondepth={setDepth} onfollow={() => (sel = null)} onclose={() => (panelOpen = false)} />
      {/if}
    </section>

    <!-- the caption under the stage: the full sentence (the Now), the moment's cause then effect, and the controls -->
    <footer class="cap">
      <div class="prog" aria-hidden="true"><i style="width:{(progress * 100).toFixed(2)}%"></i></div>
      <section class="nowline" aria-live="polite">
        {#if beat}<span class="who" style="--c:{S.actors[beat.actor]?.color || '#64748b'}">{actorName(beat.actor)}</span>{/if}
        <p class="now" data-wow="now">{st.now}</p>
      </section>
      <div class="mline" aria-live="off">
        {#if mo?.cap}<span class="mk" class:ok={mo.tone === "ok"} class:found={mo.tone === "found"} class:cause={mo.tone === "cause"}>{mo.cap.label}</span><span class="mt">{mo.cap.text}</span>{/if}
      </div>
      <div class="ctrlrow" class:folded>
        <div class="ctrl" bind:this={ctrlEl}></div>
        <div class="side">
          {#if S.lesson?.fix}
            <button class="fix" class:on={fix} aria-pressed={fix} onclick={() => (fix = !fix)} data-wow="fix">
              <span class="sw" aria-hidden="true"><span></span></span>What if it was fixed?
            </button>
          {/if}
          <button class="chip" data-wow="xray-open" aria-expanded={panelOpen} onclick={() => (panelOpen = !panelOpen)}>X-ray</button>
          <button class="chip" data-wow="theme" aria-pressed={dark} onclick={() => setTheme(!dark)}>{dark ? "Light" : "Dark"}</button>
          <button class="chip" data-wow="calm" aria-pressed={calm} onclick={() => setCalm(!calm)}>Calm {calm ? "on" : "off"}</button>
        </div>
      </div>
    </footer>
  </div>
{:else}
  <main class="loading">Loading the story…</main>
{/if}

<style>
  .app { position: relative; height: 100vh; background: var(--paper); color: var(--ink); overflow: hidden; display: flex; flex-direction: column; }
  /* the stage is everything above the caption block, so it is at least 75% of the screen and never moves when the chrome folds */
  .stage { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr; }
  .stage.open { grid-template-columns: 1fr 380px; }
  .arena-wrap { position: relative; min-height: 0; overflow: hidden; background: var(--sky-b); }
  .cam { position: absolute; left: 0; top: 0; width: 100%; height: 100%; transform-origin: 0 0; will-change: transform; }

  .flash { position: absolute; inset: 0; z-index: 3; pointer-events: none; background: color-mix(in srgb, var(--tone) 30%, #ffffff); }
  /* the title lies on the scene, above the ring. Light: a frosted white glow behind dark text in the moment's colour (no grey smudge).
     Dark: a soft dark scrim behind white text. */
  .scrim { position: absolute; z-index: 3; pointer-events: none; transform: translate(-50%, -100%); margin-top: -2px; padding: 12px 56px 14px; text-align: center; white-space: nowrap;
    background: radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0.72) 55%, rgba(255, 255, 255, 0) 100%); }
  .scrim h2 { margin: 0; line-height: 1.05; font-weight: 850; letter-spacing: -0.02em; color: var(--proof-ink); text-shadow: 0 0 10px #fff, 0 0 22px #fff, 0 1px 0 #fff; }
  .scrim.ok h2 { color: var(--ok-ink); }
  .scrim.found h2 { color: var(--scope-ink); }
  :global(:root[data-theme="dark"]) .scrim { background: radial-gradient(ellipse 50% 50% at 50% 50%, rgba(8, 12, 26, 0.8) 0%, rgba(8, 12, 26, 0.6) 55%, rgba(8, 12, 26, 0) 100%); }
  :global(:root[data-theme="dark"]) .scrim h2 { color: var(--proof); text-shadow: 0 0 3px #080c1a, 0 0 8px #080c1a, 0 0 16px #080c1a, 0 2px 18px rgba(0, 0, 0, 0.7); }
  :global(:root[data-theme="dark"]) .scrim.ok h2 { color: var(--ok); }
  :global(:root[data-theme="dark"]) .scrim.found h2 { color: var(--scope); }

  .hud { position: absolute; z-index: 4; left: 14px; top: 12px; max-width: calc(100% - 200px); display: flex; align-items: center; gap: 14px; padding: 7px 14px 7px 12px; border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 78%, transparent); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid color-mix(in srgb, var(--line-strong) 45%, transparent); box-shadow: 0 6px 22px var(--shadow); }
  .logo { width: 22px; height: 22px; fill: none; stroke: var(--accent); stroke-width: 2.5; flex: none; filter: drop-shadow(0 0 6px color-mix(in srgb, var(--accent) 55%, transparent)); }
  .hname { font-weight: 750; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 280px; }
  .phases { display: flex; gap: 6px; list-style: none; margin: 0; padding: 0; flex-wrap: nowrap; }
  .phases li { display: none; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--muted); padding: 4px 12px 4px 5px; border-radius: 999px; border: 1px solid var(--line); background: var(--paper); white-space: nowrap; }
  .hud.open .phases li { display: flex; }
  .phases li.cur { display: flex; background: var(--accent); color: var(--on-accent); border-color: var(--accent); box-shadow: 0 4px 16px color-mix(in srgb, var(--accent) 45%, transparent); }
  .phases .pn { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--chip); font-size: 12px; font-weight: 800; color: var(--ink); }
  .phases li.done { color: var(--ink); }
  .phases li.cur .pn { background: rgba(255, 255, 255, 0.25); color: var(--on-accent); }
  .counters { display: flex; gap: 16px; }
  .ctr { display: flex; align-items: baseline; gap: 6px; }
  .ctr .k { font-size: 13px; color: var(--muted); }
  .ctr .v { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .ctr .v small { font-size: 13px; color: var(--muted); font-weight: 600; }
  .ctr.hot .v { color: var(--proof-ink); }
  .pop { display: inline-block; animation: pop 320ms ease-out; }
  .pop.still { animation: none; }
  @keyframes pop { 0% { transform: scale(1.6); } 100% { transform: scale(1); } }

  .cap { flex: none; height: var(--cap); position: relative; background: var(--surface); border-top: 1px solid var(--line); box-shadow: 0 -8px 24px var(--shadow); display: flex; flex-direction: column; padding: 0 20px; z-index: 5; }
  .prog { position: absolute; left: 0; right: 0; top: -1px; height: 3px; background: var(--line); }
  .prog i { display: block; height: 100%; background: var(--accent); }
  .nowline { display: flex; align-items: flex-start; gap: 14px; height: 70px; flex: none; padding-top: 8px; }
  .who { flex: none; width: 168px; margin-top: 3px; box-sizing: border-box; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; font-weight: 700; padding: 4px 12px; border-radius: 999px; background: color-mix(in srgb, var(--c) 18%, var(--surface)); color: var(--ink); border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--ink)); }
  .now { margin: 0; font-size: 26px; line-height: 1.22; font-weight: 650; letter-spacing: -0.012em; max-width: 1300px; }
  .mline { height: 26px; flex: none; display: flex; align-items: center; gap: 10px; padding-left: 182px; font-size: 15px; }
  .mk { font-size: 12px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; padding: 2px 10px; border-radius: 999px; background: var(--proof-soft); color: var(--proof-ink); border: 1px solid var(--proof); }
  .mk.cause { background: var(--accent-soft); color: var(--accent-ink); border-color: var(--accent); }
  .mk.ok { background: var(--ok-soft); color: var(--ok-ink); border-color: var(--ok); }
  .mk.found { background: color-mix(in srgb, var(--scope) 16%, var(--surface)); color: var(--scope-ink); border-color: var(--scope); }
  .mt { color: var(--ink); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ctrlrow { height: 48px; flex: none; display: flex; align-items: center; gap: 12px; }
  /* the bar returns at once (a key press, a pause); it only fades when it folds away */
  .ctrlrow.folded { opacity: 0; transition: opacity 400ms ease-out 600ms; }
  .ctrl { flex: 1; display: flex; align-items: center; min-width: 0; }
  .ctrl :global(.pl-bar) { flex: 1; border: 0; padding: 0; gap: 10px; background: transparent;
    --pl-bg: var(--surface); --pl-fg: var(--ink); --pl-muted: var(--muted); --pl-line: var(--line-strong); --pl-accent: var(--accent); --pl-accent-fg: var(--on-accent); --pl-find: var(--proof); --pl-focus: var(--focus-ring); }
  .ctrl :global(.pl-main) { min-width: 64px; min-height: 40px; border-radius: 12px; font-size: 18px; }
  .side { display: flex; align-items: center; gap: 8px; flex: none; }
  .chip { font: 600 13px var(--font); padding: 6px 14px; border-radius: 999px; border: 1px solid var(--line-strong); background: var(--surface); color: var(--ink); cursor: pointer; min-height: 32px; }
  .chip[aria-pressed="true"], .chip[aria-expanded="true"] { background: var(--chip); }
  .fix { flex: none; display: flex; align-items: center; gap: 10px; font: 700 13px var(--font); padding: 4px 12px 4px 8px; border-radius: 999px; border: 1.5px solid var(--ok); background: var(--surface); color: var(--ok-ink); cursor: pointer; box-shadow: 0 2px 10px var(--shadow); min-height: 32px; }
  .fix .sw { width: 30px; height: 18px; border-radius: 999px; background: var(--chip); position: relative; transition: background 160ms ease-out; }
  .fix .sw span { position: absolute; left: 2px; top: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--surface); box-shadow: 0 1px 3px var(--shadow); transition: transform 160ms ease-out; }
  .fix.on .sw { background: var(--ok); }
  .fix.on .sw span { transform: translateX(12px); }

  .finding { position: absolute; z-index: 2; left: 16px; top: 64px; background: var(--surface); border: 2px solid var(--proof); border-radius: 14px; padding: 8px 14px; box-shadow: 0 6px 20px var(--shadow); transition: left 220ms ease-out, top 220ms ease-out, transform 220ms ease-out; max-width: 300px; }
  .finding.big { transition: none; left: 39%; transform: translateX(-50%) scale(var(--pop, 1)); transform-origin: 50% 0; top: 64px; box-shadow: 0 10px 40px color-mix(in srgb, var(--proof) 40%, transparent), 0 6px 20px var(--shadow); padding: 12px 24px 14px; width: max-content; max-width: 470px; text-align: center; border-width: 3px; }
  .finding.fixed { border-color: var(--ok); }
  .f-kick { font-size: 12px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: var(--proof-ink); }
  .f-kick.ok { color: var(--ok-ink); }
  .f-title { font-size: 18px; font-weight: 800; color: var(--ink); line-height: 1.15; }
  .big .f-title { font-size: 40px; letter-spacing: -0.02em; color: var(--proof-ink); }
  .fixed.big .f-title { color: var(--ok-ink); }
  .f-sub { font-size: 13px; color: var(--muted); margin-top: 2px; }
  .big .f-sub { font-size: 16px; margin-top: 4px; }

  .endcard { position: absolute; z-index: 6; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 560px; max-width: calc(100% - 24px); background: var(--surface); border-radius: 20px; padding: 24px 28px; box-shadow: 0 20px 60px var(--shadow-strong), 0 0 0 1px color-mix(in srgb, var(--accent) 25%, transparent), 0 0 60px color-mix(in srgb, var(--accent) 22%, transparent); border: 1px solid var(--line); }
  .endcard .x { position: absolute; right: 12px; top: 10px; width: 36px; height: 36px; border: 0; background: none; font-size: 24px; color: var(--muted); cursor: pointer; border-radius: 8px; }
  .e-kick { font-size: 12px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: var(--accent-ink); }
  .endcard h2 { font-size: 26px; margin: 4px 0 16px; line-height: 1.2; }
  .nums { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
  .nums div { background: var(--paper); border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; }
  .nums b { font-size: 30px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .nums span { font-size: 13px; color: var(--muted); }
  .nums .hot b { color: var(--proof-ink); }
  .turn { font-size: 16px; margin: 0 0 16px; padding: 12px 14px; background: var(--accent-soft); border-radius: 12px; }
  .e-actions { display: flex; gap: 10px; }

  .primary { font: 700 15px var(--font); background: var(--accent); color: var(--on-accent); border: 0; border-radius: 12px; padding: 10px 20px; cursor: pointer; min-height: 44px; }
  .ghost { font: 600 14px var(--font); background: var(--surface); color: var(--ink); border: 1px solid var(--line-strong); border-radius: 10px; padding: 8px 12px; cursor: pointer; min-height: 40px; }
  .error, .loading { padding: 48px; font-size: 18px; }
  @media (prefers-reduced-motion: reduce) { .ctrlrow.folded { transition: none; } }
</style>
