<script>
  import Stage from '../components/Stage.svelte';
  import Slide from '../components/Slide.svelte';
  import { slides, slideErrors, questions, OPTION_LETTERS } from '../lib/slides.js';
  import { isConfigured } from '../lib/firebase.js';
  import { authState, hostLogin, logout } from '../lib/auth.svelte.js';
  import {
    live,
    connect,
    currentIndex,
    setSlide,
    questionState,
    effectiveState,
    secondsLeft,
    closeQuestion,
    revealQuestion,
    sessionStatus,
    startSession,
    endSession,
    resetSession,
  } from '../lib/session.svelte.js';
  import { roster, watchRoster, watch, joinedPeople } from '../lib/quiz.svelte.js';
  import { keepAwake } from '../lib/wakelock.js';
  import { scoreQuestion, standings } from '../lib/scoring.js';
  import { downloadResultsCsv } from '../lib/export.js';

  let password = $state('');
  let loginError = $state('');
  let loggingIn = $state(false);
  let actionError = $state('');

  if (isConfigured) connect();

  // Keep the host's screen (often a phone) awake while signed in.
  $effect(() => {
    if (authState.isHost) return keepAwake();
  });

  const index = $derived(currentIndex());
  const slide = $derived(slides[index]);
  const nextSlide = $derived(slides[index + 1]);

  // Participants + who has answered the current question.
  $effect(() => {
    if (authState.isHost) watchRoster();
  });

  const people = $derived(joinedPeople());

  let currentAnswers = $state({});
  const currentQid = $derived(slide.type === 'question' ? slide.id : null);
  $effect(() => {
    currentAnswers = {};
    if (!authState.isHost || !currentQid) return;
    return watch(`answers/${currentQid}`, (v) => (currentAnswers = v ?? {}));
  });
  const answeredCount = $derived(people.filter((p) => currentAnswers[p.uid]).length);

  // Current question: timer-aware state + live per-option counts (host only).
  const rawQ = $derived(questionState(currentQid));
  const qState = $derived(effectiveState(rawQ));
  const left = $derived(secondsLeft(rawQ));
  const q = $derived({ ...rawQ, state: qState, answered: answeredCount });
  const liveCounts = $derived(
    currentQid
      ? slide.options.map(
          (_, i) => people.filter((p) => currentAnswers[p.uid]?.choice === i).length
        )
      : []
  );

  // Tidy-up: record "closed" when the timer runs out. Screens and the database
  // rules already treat an expired question as closed, so nothing depends on
  // this panel being open.
  let autoClosed = null;
  $effect(() => {
    if (authState.isHost && rawQ.state === 'open' && qState === 'closed' && autoClosed !== currentQid) {
      autoClosed = currentQid;
      closeQuestion(currentQid).catch(() => (autoClosed = null));
    }
  });

  async function run(action, what) {
    try {
      actionError = '';
      await action();
    } catch (e) {
      actionError = `Couldn't ${what}: ${e.message}`;
    }
  }

  const close = () => run(() => closeQuestion(currentQid), 'close the question');
  // Reveal also scores the question (see scoring.js) so every screen can show
  // points and the leaderboard without reading raw answers.
  const reveal = () =>
    run(
      () =>
        revealQuestion(
          currentQid,
          liveCounts,
          scoreQuestion(currentAnswers, slide, rawQ, roster.list)
        ),
      'reveal the answer'
    );

  const entries = $derived(standings(live.session?.questions, roster.list));
  let showAllScores = $state(false);

  // --- session lifecycle ---
  const status = $derived(sessionStatus());
  const isActive = $derived(status === 'active');
  const hasData = $derived(
    status !== 'idle' || people.length > 0 || !!live.session?.questions
  );
  const STATUS_LABEL = { idle: 'Not started', active: 'Live', ended: 'Ended' };

  let resetDialog = $state();
  let exportFirst = $state(true);
  let busy = $state(false);

  const start = () => run(startSession, 'start the session');

  function end() {
    if (confirm('End the session? Answers lock and everyone sees the final results.')) {
      run(endSession, 'end the session');
    }
  }

  const exportCsv = () =>
    run(() => downloadResultsCsv(roster.list, live.session?.questions), 'export results');

  function openReset() {
    exportFirst = people.length > 0;
    resetDialog.showModal();
  }

  async function doReset() {
    busy = true;
    await run(async () => {
      if (exportFirst && people.length > 0) {
        await downloadResultsCsv(roster.list, live.session?.questions);
      }
      await resetSession();
    }, 'reset the session');
    busy = false;
    resetDialog.close();
  }

  function go(i) {
    if (!isActive || i < 0 || i >= slides.length || i === index) return;
    run(() => setSlide(i), 'change slide');
  }

  async function submitLogin(e) {
    e.preventDefault();
    loggingIn = true;
    loginError = (await hostLogin(password)) ?? '';
    loggingIn = false;
    if (!loginError) password = '';
  }

  function onKey(e) {
    if (!authState.isHost) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['INPUT', 'TEXTAREA', 'BUTTON', 'A'].includes(e.target.tagName) && e.key === ' ') return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) go(index + 1);
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) go(index - 1);
    else return;
    e.preventDefault();
  }

  function label(s) {
    if (s.type === 'intro') return `Get ready: Q${questions.indexOf(s.question) + 1}`;
    if (s.type === 'question') return `Q${questions.indexOf(s) + 1}: ${s.prompt}`;
    if (s.type === 'leaderboard') return `🏆 ${s.title ?? 'Leaderboard'}`;
    return s.title ?? '(untitled)';
  }
</script>

<svelte:window onkeydown={onKey} />

{#if !isConfigured}
  <main class="screen center narrow">
    <h1>Firebase isn't configured yet</h1>
    <p class="muted">
      Follow the "Firebase setup" section in README.md, then paste your config into
      <code>src/firebase.config.js</code>.
    </p>
    <p class="muted">Meanwhile, slides work in local mode at <a href="#/present">#/present</a>.</p>
  </main>
{:else if slideErrors.length}
  <main class="screen narrow">
    <h1 class="err">slides.json has problems</h1>
    <ul>{#each slideErrors as err}<li>{err}</li>{/each}</ul>
  </main>
{:else if !authState.ready}
  <main class="screen center"><p class="muted">Loading…</p></main>
{:else if !authState.isHost}
  <main class="screen center">
    <form class="login" onsubmit={submitLogin}>
      <h1>Host login</h1>
      <input
        type="password"
        placeholder="Host password"
        autocomplete="current-password"
        bind:value={password}
        required
      />
      <button type="submit" disabled={loggingIn || !password}>
        {loggingIn ? 'Signing in…' : 'Sign in'}
      </button>
      {#if loginError}<p class="err">{loginError}</p>{/if}
    </form>
  </main>
{:else}
  <div class="host">
    <header>
      <h1>Host</h1>
      <span class="status" class:on={live.connected} title={live.connected ? 'Connected' : 'Offline'}>
        <span class="status-text">{live.connected ? 'Connected' : live.everConnected ? 'Offline' : 'Connecting…'}</span>
      </span>
      <span class="spacer"></span>
      <a class="btn small" href="#/present" target="_blank" rel="noopener">Presenter ↗</a>
      <button class="btn small ghost" onclick={logout}>Sign out</button>
    </header>

    <div class="sessionbar">
      <span class="sbadge {status}">{STATUS_LABEL[status]}</span>
      <span class="muted joined">{people.length} joined</span>
      <span class="spacer"></span>
      {#if status === 'idle'}
        <button class="btn primary" onclick={start}>Start session</button>
      {:else if status === 'active'}
        <button class="btn" onclick={end}>End session</button>
      {/if}
      <button class="btn" onclick={exportCsv} disabled={people.length === 0}>Export CSV</button>
      {#if hasData}
        <button class="btn danger" onclick={openReset}>Reset…</button>
      {/if}
    </div>

    {#if status === 'idle'}
      <p class="banner info">
        Not started. Press <b>Start session</b> to go live — participants can't join until then.
      </p>
    {:else if status === 'ended'}
      <p class="banner info">
        Session ended — answers are locked and screens show the final results. Export the CSV, then
        Reset to run it again.
      </p>
    {/if}
    {#if live.error}
      <p class="banner">Can't read session: {live.error}</p>
    {/if}
    {#if actionError}
      <p class="banner">{actionError}</p>
    {/if}

    <div class="layout">
      <section class="main">
        <div class="label">Slide {index + 1} of {slides.length}</div>
        <Stage inline>
          <Slide
            {slide}
            {q}
            playerCount={people.length}
            secondsLeft={left}
            {entries}
            people={isActive ? people : undefined}
          />
        </Stage>

        {#if currentQid}
          <div class="qstatus">
            <div>
              {#if qState === 'open'}
                <span class="dot open"></span> Answers open
                {#if left !== null}· <strong>{left}s</strong>{/if}
              {:else if qState === 'closed'}
                <span class="dot"></span> Answers closed
              {:else if qState === 'revealed'}
                <span class="dot revealed"></span> Revealed
              {/if}
              <span class="muted">· {answeredCount}/{people.length} answered</span>
            </div>
            <div class="livecounts" title="Only you can see these until the reveal">
              {#each slide.options as _, i}
                <span class:correct={i === slide.correct}>
                  <b>{OPTION_LETTERS[i]}</b>
                  {liveCounts[i]}{#if i === slide.correct}&nbsp;✓{/if}
                </span>
              {/each}
            </div>
          </div>
        {/if}

        <!-- Fixed to the bottom of the screen on phones (thumb reach). -->
        <div class="controls">
          <button class="btn" onclick={() => go(index - 1)} disabled={!isActive || index === 0}>
            ← <span class="wide-only">Prev</span>
          </button>
          {#if isActive && currentQid && qState === 'open'}
            <button class="btn action" onclick={close}>Close <span class="wide-only">answers</span></button>
          {/if}
          {#if isActive && currentQid && (qState === 'open' || qState === 'closed')}
            <button class="btn action primary" onclick={reveal}>Reveal</button>
          {/if}
          <button
            class="btn"
            class:primary={!currentQid || qState === 'revealed'}
            onclick={() => go(index + 1)}
            disabled={!isActive || index === slides.length - 1}
          >
            <span class="wide-only">Next</span> →
          </button>
        </div>
        <p class="hint muted">Keyboard: ← / → (or PageUp / PageDown, Space)</p>
      </section>

      <aside>
        <div class="panel">
          <div class="label">Speaker notes</div>
          {#if slide.notes}
            <p class="notes">{slide.notes}</p>
          {:else}
            <p class="muted">No notes for this slide.</p>
          {/if}
        </div>

        <div class="panel">
          <div class="label">
            Participants ({people.length})
            {#if currentQid}
              <span class="answered">— answered {answeredCount} / {people.length}</span>
            {/if}
          </div>
          {#if people.length === 0}
            <p class="muted">Nobody has joined yet. Participants open <code>#/join</code>.</p>
          {:else}
            <ul class="people">
              {#each people as p (p.uid)}
                <li class:done={currentQid && currentAnswers[p.uid]}>
                  {#if currentQid}<span class="tick">{currentAnswers[p.uid] ? '✓' : '…'}</span>{/if}
                  {p.name}
                </li>
              {/each}
            </ul>
          {/if}
        </div>

        <div class="panel">
          <div class="label">Scores</div>
          {#if entries.every((e) => e.score === 0)}
            <p class="muted">No points yet — scores update when you reveal a question.</p>
          {:else}
            <ol class="scores">
              {#each showAllScores ? entries : entries.slice(0, 5) as e (e.uid)}
                <li>
                  <span class="num">{e.rank}</span>
                  <span class="text">{e.name}</span>
                  <span class="pts">{e.score.toLocaleString()}</span>
                </li>
              {/each}
            </ol>
            {#if entries.length > 5}
              <button class="linkish" onclick={() => (showAllScores = !showAllScores)}>
                {showAllScores ? 'Show top 5' : `Show all ${entries.length}`}
              </button>
            {/if}
          {/if}
        </div>

        <div class="panel">
          <div class="label">Next up</div>
          {#if nextSlide}
            <Stage inline><Slide slide={nextSlide} {entries} /></Stage>
          {:else}
            <p class="muted">End of deck.</p>
          {/if}
        </div>

        <div class="panel">
          <div class="label">All slides — tap to jump</div>
          <ol class="list">
            {#each slides as s, i}
              <li>
                <button class:current={i === index} onclick={() => go(i)}>
                  <span class="num">{i + 1}</span>
                  <span class="text">{label(s)}</span>
                </button>
              </li>
            {/each}
          </ol>
        </div>
      </aside>
    </div>

    <dialog bind:this={resetDialog} class="dialog">
      <h2>Reset the session?</h2>
      <p>
        {#if people.length > 0}
          This deletes all {people.length} participants with their answers and scores, and returns
          to “Not started”. It can't be undone.
        {:else}
          This clears the session's progress and returns to “Not started”.
        {/if}
      </p>
      {#if people.length > 0}
        <label class="check">
          <input type="checkbox" bind:checked={exportFirst} />
          Download results CSV first
        </label>
      {/if}
      <div class="dialog-buttons">
        <button class="btn" onclick={() => resetDialog.close()} disabled={busy}>Cancel</button>
        <button class="btn danger solid" onclick={doReset} disabled={busy}>
          {busy ? 'Resetting…' : 'Reset'}
        </button>
      </div>
    </dialog>
  </div>
{/if}

<style>
  .narrow { max-width: 640px; margin: 0 auto; }
  .err { color: var(--wrong); }

  button, .btn { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }

  .login { display: grid; gap: 12px; width: min(320px, 100%); }
  .login h1 { margin: 0 0 8px; }
  input {
    font: inherit;
    font-size: 1.1rem; /* >= 16px prevents iOS zoom-on-focus */
    padding: 12px;
    border-radius: 8px;
    border: 1px solid #334155;
    background: var(--surface);
    color: var(--text);
  }

  .btn,
  .login button,
  .list button {
    font: inherit;
    cursor: pointer;
    border: 1px solid #334155;
    background: var(--surface);
    color: var(--text);
    border-radius: 10px;
    padding: 10px 16px;
    min-height: 44px;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  .btn:hover:not(:disabled),
  .list button:hover { border-color: var(--accent); }
  .btn:disabled,
  .login button:disabled { opacity: 0.35; cursor: default; }
  .btn.primary,
  .login button { background: var(--accent); border-color: var(--accent); color: white; }
  .btn.ghost { background: transparent; }
  .btn.small { min-height: 36px; padding: 6px 12px; font-size: 0.9rem; }

  .host { padding: 16px; max-width: 1400px; margin: 0 auto; }
  header { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
  header h1 { margin: 0; font-size: 1.3rem; }
  .spacer { flex: 1; }
  .status { font-size: 0.85rem; color: var(--wrong); white-space: nowrap; }
  .status.on { color: var(--correct); }
  .status::before { content: '●'; margin-right: 4px; }

  .sessionbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
    background: var(--surface);
    border-radius: 10px;
    padding: 8px 10px;
    margin-bottom: 12px;
  }
  .sbadge {
    font-weight: 700;
    font-size: 0.85rem;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid var(--muted);
    color: var(--muted);
  }
  .sbadge.active { border-color: var(--correct); color: var(--correct); }
  .sbadge.active::before { content: '● '; }
  .sbadge.ended { border-color: var(--accent); color: #a5b4fc; }
  .joined { font-size: 0.9rem; }
  .btn.danger { color: #fca5a5; border-color: color-mix(in srgb, var(--wrong) 60%, #334155); }
  .btn.danger.solid { background: var(--wrong); border-color: var(--wrong); color: white; }
  .banner.info { background: color-mix(in srgb, var(--accent) 18%, var(--surface)); }

  .dialog {
    background: var(--surface);
    color: var(--text);
    border: 1px solid #334155;
    border-radius: 14px;
    padding: 20px;
    width: min(420px, calc(100vw - 32px));
  }
  .dialog::backdrop { background: rgb(0 0 0 / 0.6); }
  .dialog h2 { margin: 0 0 8px; font-size: 1.25rem; }
  .dialog p { color: var(--muted); line-height: 1.45; }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; cursor: pointer; }
  .check input { width: 20px; height: 20px; }
  .dialog-buttons { display: flex; gap: 10px; justify-content: flex-end; margin-top: 12px; }

  .banner {
    padding: 10px 14px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--wrong) 20%, var(--surface));
  }

  .layout { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 20px; }
  .main, .panel { min-width: 0; }

  .label {
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
    margin-bottom: 8px;
  }

  .qstatus {
    margin-top: 12px;
    background: var(--surface);
    border-radius: 10px;
    padding: 10px 14px;
    display: grid;
    gap: 6px;
  }
  .dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--muted);
    margin-right: 4px;
  }
  .dot.open { background: var(--correct); animation: pulse 1.2s infinite; }
  .dot.revealed { background: var(--accent); }
  @keyframes pulse { 50% { opacity: 0.4; } }
  .livecounts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    font-variant-numeric: tabular-nums;
    color: var(--muted);
    font-size: 0.9rem;
  }
  .livecounts b { color: var(--text); }
  .livecounts .correct { color: var(--correct); }

  .controls { display: flex; gap: 10px; margin-top: 14px; }
  .controls .btn { flex: 1; font-size: 1.1rem; padding: 14px 12px; }
  .controls .action { flex: 1.3; }
  .hint { font-size: 0.85rem; }

  aside { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-content: start; }
  .panel { background: var(--surface); border-radius: 10px; padding: 14px; }
  .notes { white-space: pre-wrap; margin: 0; font-size: 1.05rem; line-height: 1.45; }

  .answered { text-transform: none; letter-spacing: 0; color: var(--text); }
  .people {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-height: 30vh;
    overflow-y: auto;
  }
  .people li {
    background: var(--bg);
    border: 1px solid #334155;
    border-radius: 999px;
    padding: 3px 10px;
    font-size: 0.9rem;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .people li.done { border-color: var(--correct); }
  .tick { color: var(--muted); margin-right: 2px; }
  .done .tick { color: var(--correct); }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 4px;
    max-height: 40vh;
    overflow-y: auto;
  }
  .list button {
    width: 100%;
    justify-content: flex-start;
    gap: 10px;
    text-align: left;
    padding: 6px 10px;
    min-height: 40px;
    background: transparent;
    border-color: transparent;
  }
  .list button.current {
    background: color-mix(in srgb, var(--accent) 30%, transparent);
    border-color: var(--accent);
  }
  .scores { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .scores li { display: flex; gap: 10px; align-items: center; padding: 4px 2px; }
  .scores .text { flex: 1; }
  .pts { font-variant-numeric: tabular-nums; font-weight: 600; }
  .linkish {
    font: inherit;
    font-size: 0.9rem;
    background: none;
    border: none;
    color: #a5b4fc;
    padding: 8px 0 0;
    min-height: 32px;
    cursor: pointer;
  }
  .num { color: var(--muted); min-width: 1.5em; font-variant-numeric: tabular-nums; }
  .text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Phones / narrow windows: one column, controls pinned to the bottom. */
  @media (max-width: 900px) {
    .host { padding: 12px 12px calc(96px + env(safe-area-inset-bottom)); }
    .layout { grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .controls {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 10;
      margin: 0;
      padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
      background: color-mix(in srgb, var(--bg) 92%, transparent);
      backdrop-filter: blur(8px);
      border-top: 1px solid #334155;
    }
    .controls .btn { min-height: 56px; }
    .hint { display: none; }
  }
  @media (max-width: 480px) {
    .wide-only { display: none; }
    .status-text { display: none; }
    .controls:has(.action) .btn:not(.action) { flex: 0.6; }
  }
  @media (pointer: coarse) {
    .list button { min-height: 48px; }
  }
</style>
