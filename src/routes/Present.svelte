<script>
  import Stage from '../components/Stage.svelte';
  import Slide from '../components/Slide.svelte';
  import { slides, slideErrors } from '../lib/slides.js';
  import { isConfigured } from '../lib/firebase.js';
  import {
    live,
    connect,
    currentIndex,
    questionState,
    effectiveState,
    secondsLeft,
    sessionStatus,
  } from '../lib/session.svelte.js';
  import { authState, ensureParticipantAuth } from '../lib/auth.svelte.js';
  import { roster, watchRoster, watch, joinedPeople } from '../lib/quiz.svelte.js';
  import { keepAwake } from '../lib/wakelock.js';
  import { standings } from '../lib/scoring.js';

  // Live mode: the host drives the slide via Firebase.
  // Local mode: keyboard navigation — used when Firebase isn't configured yet,
  // or explicitly with #/present?local for rehearsing.
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const localMode = !isConfigured || params.has('local');

  // Optional ?slide=N (1-based) start position in local mode.
  const startParam = Number(params.get('slide'));
  let localIndex = $state(
    Number.isInteger(startParam) && startParam > 0 ? Math.min(startParam, slides.length) - 1 : 0
  );

  if (!localMode) connect();

  const index = $derived(localMode ? localIndex : currentIndex());
  // When the session has ended, the screen shows the final leaderboard.
  const FINAL = { type: 'leaderboard', title: 'Final results' };
  const status = $derived(localMode ? 'active' : sessionStatus());
  const slide = $derived(status === 'ended' ? FINAL : slides[index]);

  $effect(keepAwake);

  // The presenter reads participants and "who answered" itself (signed in
  // anonymously, or as the host if this browser is logged in), so it keeps
  // working when the host panel is closed.
  $effect(() => {
    if (localMode || !authState.ready) return;
    if (!authState.user) ensureParticipantAuth().catch(() => {});
    else watchRoster();
  });

  const qid = $derived(!localMode && slide.type === 'question' ? slide.id : null);
  let answeredBy = $state({});
  $effect(() => {
    answeredBy = {};
    if (!qid || !authState.user) return;
    return watch(`answered/${qid}`, (v) => (answeredBy = v ?? {}));
  });

  const playerCount = $derived(Object.keys(roster.list).length);
  const entries = $derived(localMode ? [] : standings(live.session?.questions, roster.list));

  // Live question state (timer-aware state, answered count, results).
  const q = $derived.by(() => {
    if (!qid) return {};
    const raw = questionState(qid);
    return {
      ...raw,
      state: effectiveState(raw),
      answered: Object.keys(answeredBy).filter((uid) => roster.list[uid]).length,
    };
  });

  function go(i) {
    localIndex = Math.max(0, Math.min(slides.length - 1, i));
    history.replaceState(null, '', `#/present?local&slide=${localIndex + 1}`);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  const NAV = {
    ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1,
    ArrowLeft: -1, ArrowUp: -1, PageUp: -1,
  };

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'f' || e.key === 'F') {
      toggleFullscreen();
    } else if (localMode && e.key in NAV) {
      go(localIndex + NAV[e.key]);
    } else if (localMode && e.key === 'Home') {
      go(0);
    } else if (localMode && e.key === 'End') {
      go(slides.length - 1);
    } else {
      return;
    }
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={onKey} />

{#if slideErrors.length}
  <main class="screen errors">
    <h1>slides.json has problems</h1>
    <ul>
      {#each slideErrors as err}<li>{err}</li>{/each}
    </ul>
  </main>
{:else if !localMode && live.error}
  <main class="screen center">
    <h1>Can't read the session</h1>
    <p class="muted">{live.error}</p>
    <p class="muted">Check that database.rules.json has been published in the Firebase console.</p>
  </main>
{:else if !localMode && !live.ready}
  <main class="screen center"><p class="muted">Connecting…</p></main>
{:else}
  <Stage>
    {#key status === 'ended' ? -1 : index}
      <div class="slide-wrap">
        <Slide
          {slide}
          {q}
          {playerCount}
          {entries}
          people={!localMode && status === 'active' ? joinedPeople() : undefined}
          secondsLeft={secondsLeft(q)}
        />
      </div>
    {/key}
    {#if status === 'idle'}
      <div class="waiting-note">Waiting for the host to start…</div>
    {/if}
    <div class="counter">
      {#if localMode}<span class="badge">local</span>{/if}
      {index + 1} / {slides.length}
    </div>
    {#if !localMode && live.showOffline}
      <div class="offline">Reconnecting…</div>
    {/if}
  </Stage>
{/if}

<style>
  .slide-wrap { height: 100%; animation: fade 0.25s ease-out; }
  @keyframes fade { from { opacity: 0; transform: translateY(0.5cqw); } }
  .counter {
    position: absolute;
    right: 1.5cqw;
    bottom: 1cqw;
    font-size: 1.2cqw;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .waiting-note {
    position: absolute;
    left: 1.5cqw;
    bottom: 1cqw;
    font-size: 1.3cqw;
    color: var(--muted);
  }
  .badge {
    border: 1px solid currentColor;
    border-radius: 0.4cqw;
    padding: 0 0.5cqw;
    margin-right: 0.6cqw;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .offline {
    position: absolute;
    top: 1cqw;
    right: 1.5cqw;
    font-size: 1.3cqw;
    background: var(--wrong);
    color: white;
    padding: 0.4cqw 1cqw;
    border-radius: 0.5cqw;
  }
  .errors { max-width: 720px; margin: 0 auto; }
  .errors h1 { color: var(--wrong); }
  .errors li { margin: 0.5em 0; }
</style>
