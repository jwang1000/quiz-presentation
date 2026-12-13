<script>
  import { slides, questions, OPTION_LETTERS } from '../lib/slides.js';
  import { isConfigured } from '../lib/firebase.js';
  import { authState, ensureParticipantAuth } from '../lib/auth.svelte.js';
  import {
    live,
    connect,
    currentIndex,
    questionState,
    effectiveState,
    secondsLeft,
    sessionStatus,
  } from '../lib/session.svelte.js';
  import {
    roster,
    watchRoster,
    joinQuiz,
    nameTaken,
    cleanName,
    submitAnswer,
    watch,
    joinedPeople,
    NAME_MAX,
  } from '../lib/quiz.svelte.js';
  import { standings } from '../lib/scoring.js';
  import PeopleList from '../components/PeopleList.svelte';

  let authError = $state('');
  let name = $state('');
  let joinError = $state('');
  let joining = $state(false);

  let myAnswer = $state(null); // { choice, answeredAt } from the database
  let pendingChoice = $state(null); // optimistic, until the write lands
  let answerError = $state('');

  if (isConfigured) connect();

  // Sign in anonymously on arrival (needed to read the roster for the
  // duplicate-name check). Skipped if this browser is signed in as the host.
  $effect(() => {
    if (!isConfigured || !authState.ready || authState.user) return;
    ensureParticipantAuth().catch((e) => {
      authError =
        e.code === 'auth/operation-not-allowed'
          ? 'Anonymous sign-in is not enabled in the Firebase console.'
          : `Couldn't connect (${e.code ?? e.message}).`;
    });
  });

  $effect(() => {
    if (authState.user && !authState.isHost) watchRoster();
  });

  const uid = $derived(authState.user?.uid);
  const people = $derived(joinedPeople());
  const me = $derived(uid ? roster.list[uid] : null);
  const slide = $derived(slides[currentIndex()]);
  const question = $derived(
    slide.type === 'question' && live.session?.currentQuestion === slide.id ? slide : null
  );

  // Follow my answer for the current question (survives refresh).
  $effect(() => {
    myAnswer = null;
    pendingChoice = null;
    answerError = '';
    if (!question || !uid) return;
    return watch(`answers/${question.id}/${uid}`, (v) => {
      myAnswer = v;
      pendingChoice = null;
    });
  });

  const selected = $derived(pendingChoice ?? myAnswer?.choice ?? null);

  const q = $derived(questionState(question?.id));
  const left = $derived(secondsLeft(q));
  // Open by session state and (for timed questions) the clock — the database
  // rules enforce the same cutoff with a 2s grace.
  const canAnswer = $derived(effectiveState(q) === 'open');
  const isCorrect = $derived(question && selected === question.correct);

  const status = $derived(sessionStatus());
  const entries = $derived(standings(live.session?.questions, roster.list));
  const mine = $derived(entries.find((e) => e.uid === uid));
  const myPoints = $derived(q.results?.[uid]?.points ?? 0);

  async function submitName(e) {
    e.preventDefault();
    const n = cleanName(name);
    if (!n) return;
    if (nameTaken(n, uid)) {
      joinError = 'That name is taken — try another.';
      return;
    }
    joining = true;
    joinError = '';
    try {
      await joinQuiz(n);
    } catch (err) {
      joinError = `Couldn't join (${err.code ?? err.message}).`;
    }
    joining = false;
  }

  async function choose(i) {
    if (!question || !canAnswer || i === selected) return;
    pendingChoice = i;
    answerError = '';
    try {
      await submitAnswer(question.id, uid, i);
    } catch {
      pendingChoice = null;
      answerError = 'Answer not accepted — the question may have closed.';
    }
  }
</script>

{#if !isConfigured}
  <main class="screen center">
    <h1>Not set up yet</h1>
    <p class="muted">The host hasn't configured Firebase.</p>
  </main>
{:else if authError}
  <main class="screen center">
    <h1>Can't connect</h1>
    <p class="muted">{authError}</p>
  </main>
{:else if authState.isHost}
  <main class="screen center">
    <h1>You're signed in as the host</h1>
    <p class="muted">
      This browser is logged in to the host panel, so it can't also join as a participant. Use
      another device, another browser, or a private/incognito window.
    </p>
  </main>
{:else if roster.error}
  <main class="screen center">
    <h1>Can't load the quiz</h1>
    <p class="muted">{roster.error}</p>
    <p class="muted">(Host: publish the latest database.rules.json in the Firebase console.)</p>
  </main>
{:else if !authState.user || !live.ready || !roster.ready}
  <main class="screen center"><p class="muted">Connecting…</p></main>
{:else if live.error}
  <main class="screen center">
    <h1>Can't connect</h1>
    <p class="muted">{live.error}</p>
  </main>
{:else if status === 'idle'}
  <main class="screen center">
    <h1>Hang tight!</h1>
    <p class="muted">The quiz hasn't started yet. This page will update when it does.</p>
  </main>
{:else if status === 'ended'}
  <main class="screen center">
    {#if mine}
      <p class="muted">Quiz over — final results</p>
      <div class="rank-big">#{mine.rank}</div>
      <p class="muted">of {entries.length}</p>
      <p class="rank-score">{mine.score.toLocaleString()} points · {mine.correct} correct</p>
      <p class="muted">Thanks for playing, {mine.name}!</p>
    {:else}
      <h1>This quiz has ended</h1>
      <p class="muted">Thanks for stopping by.</p>
    {/if}
  </main>
{:else if !me}
  <main class="screen center">
    <form class="join" onsubmit={submitName}>
      <h1>Join the quiz</h1>
      <input
        bind:value={name}
        placeholder="Your name"
        maxlength={NAME_MAX}
        autocomplete="nickname"
        autocapitalize="words"
        enterkeyhint="go"
        required
      />
      <button type="submit" disabled={joining || !cleanName(name)}>
        {joining ? 'Joining…' : 'Join'}
      </button>
      {#if joinError}<p class="err">{joinError}</p>{/if}
    </form>
  </main>
{:else}
  <div class="player">
    <header>
      <span class="me">{me.name}</span>
      {#if mine && mine.score > 0}<span class="total">{mine.score.toLocaleString()} pts</span>{/if}
      {#if live.showOffline}<span class="err">Reconnecting…</span>{/if}
    </header>

    {#if question && q.state === 'revealed'}
      <main
        class="result center"
        class:right={selected !== null && isCorrect}
        class:wrong={selected !== null && !isCorrect}
      >
        {#if selected === null}
          <div class="big-icon">–</div>
          <h1>No answer</h1>
        {:else if isCorrect}
          <div class="big-icon">✓</div>
          <h1>Correct!</h1>
        {:else}
          <div class="big-icon">✗</div>
          <h1>Wrong</h1>
        {/if}
        <p class="answer-line">
          Answer: <b>{OPTION_LETTERS[question.correct]} — {question.options[question.correct]}</b>
        </p>
        {#if selected !== null && !isCorrect}
          <p class="answer-line muted-ish">
            You said {OPTION_LETTERS[selected]} — {question.options[selected]}
          </p>
        {/if}
        {#if myPoints > 0}
          <p class="points">+{myPoints.toLocaleString()} points</p>
        {/if}
        {#if mine}
          <p class="answer-line">
            Total {mine.score.toLocaleString()} · #{mine.rank} of {entries.length}
          </p>
        {/if}
      </main>
    {:else if question && q.state && !canAnswer}
      <main class="waiting center">
        <h1>{q.timeLimit ? "Time's up!" : 'Answers closed'}</h1>
        {#if selected !== null}
          <p class="muted">
            You answered <b class="txt">{OPTION_LETTERS[selected]} — {question.options[selected]}</b>
          </p>
        {:else}
          <p class="muted">You didn't answer this one.</p>
        {/if}
        <p class="muted">Watch the main screen for the answer…</p>
      </main>
    {:else if question && q.state === 'open'}
      <div class="q-meta">
        <span>Question {questions.indexOf(question) + 1} of {questions.length}</span>
        {#if left !== null}
          <span class="countdown" class:urgent={left <= 5}>{left}s</span>
        {/if}
      </div>
      <div class="options" class:two={question.options.length === 2}>
        {#each question.options as opt, i}
          <button
            class="opt"
            class:selected={selected === i}
            class:dim={selected !== null && selected !== i}
            style="--c: var(--opt-{OPTION_LETTERS[i].toLowerCase()})"
            onclick={() => choose(i)}
          >
            <span class="letter">{OPTION_LETTERS[i]}</span>
            <span class="text">{opt}</span>
            {#if selected === i}<span class="check">✓</span>{/if}
          </button>
        {/each}
      </div>
      <p class="status">
        {#if answerError}
          <span class="err">{answerError}</span>
        {:else if selected !== null}
          Answer locked in — you can change it until answers close.
        {:else}
          Tap your answer.
        {/if}
      </p>
    {:else if slide.type === 'intro'}
      <main class="waiting center">
        <p class="muted">Question {questions.indexOf(slide.question) + 1} of {questions.length}</p>
        <h1>Get ready!</h1>
        <p class="muted">Read the question on the main screen — answer buttons appear here next.</p>
      </main>
    {:else if slide.type === 'leaderboard' && mine}
      <main class="waiting center">
        <p class="muted">{slide.title ?? 'Leaderboard'}</p>
        <div class="rank-big">#{mine.rank}</div>
        <p class="muted">of {entries.length}</p>
        <p class="rank-score">{mine.score.toLocaleString()} points · {mine.correct} correct</p>
      </main>
    {:else}
      <main class="waiting center">
        <h1>You're in!</h1>
        <p class="muted">Watch the main screen — answer buttons appear here when a question is up.</p>
        <div class="people">
          <p class="muted">{people.length} joined</p>
          <PeopleList {people} meUid={uid} />
        </div>
      </main>
    {/if}
  </div>
{/if}

<style>
  h1 { margin: 0.2em 0; }
  .err { color: var(--wrong); }

  .join { display: grid; gap: 12px; width: min(340px, 100%); }
  input {
    font: inherit;
    font-size: 1.2rem;
    padding: 14px;
    border-radius: 10px;
    border: 1px solid #334155;
    background: var(--surface);
    color: var(--text);
  }
  .join button {
    font: inherit;
    font-size: 1.2rem;
    font-weight: 600;
    padding: 14px;
    border-radius: 10px;
    border: none;
    background: var(--accent);
    color: white;
    cursor: pointer;
  }
  .join button:disabled { opacity: 0.4; cursor: default; }

  .player {
    height: 100dvh;
    display: flex;
    flex-direction: column;
    padding: 12px 16px 16px;
    gap: 10px;
  }
  header { display: flex; justify-content: space-between; align-items: center; font-weight: 600; }
  .me { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .q-meta {
    color: var(--muted);
    font-size: 0.9rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .countdown {
    font-size: 1.3rem;
    font-weight: 800;
    color: var(--text);
    font-variant-numeric: tabular-nums;
    letter-spacing: 0;
    text-transform: none;
  }
  .countdown.urgent { color: var(--wrong); }

  .people { margin-top: 1.5rem; font-size: 0.95rem; width: 100%; max-width: 420px; }
  .people :global(ul) { justify-content: center; }

  .result {
    flex: 1;
    display: flex;
    flex-direction: column;
    text-align: center;
    border-radius: 20px;
    padding: 16px;
    background: var(--surface);
  }
  .result.right { background: color-mix(in srgb, var(--correct) 30%, var(--bg)); }
  .result.wrong { background: color-mix(in srgb, var(--wrong) 30%, var(--bg)); }
  .big-icon { font-size: 5rem; font-weight: 900; line-height: 1; }
  .result h1 { font-size: 2.4rem; }
  .answer-line { margin: 0.4em 0; font-size: 1.05rem; }
  .muted-ish { opacity: 0.8; }
  .txt { color: var(--text); }
  .total { font-variant-numeric: tabular-nums; color: var(--muted); white-space: nowrap; }
  .points { font-size: 1.8rem; font-weight: 800; margin: 0.4em 0 0.1em; }
  .rank-big { font-size: 5rem; font-weight: 900; line-height: 1; }
  .rank-score { font-size: 1.2rem; font-weight: 600; }

  .options {
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 1fr;
    gap: 12px;
    min-height: 0;
  }
  .options.two { grid-template-columns: 1fr; }

  .opt {
    position: relative;
    font: inherit;
    border: 3px solid transparent;
    border-radius: 16px;
    background: var(--c);
    color: #0b1020;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 10px;
    cursor: pointer;
    transition: transform 0.1s, opacity 0.15s;
    -webkit-tap-highlight-color: transparent;
  }
  .opt:active { transform: scale(0.97); }
  .opt.selected { border-color: white; box-shadow: 0 0 0 3px var(--c); }
  .opt.dim { opacity: 0.35; }
  .letter { font-size: 2.6rem; font-weight: 900; line-height: 1; }
  .text { font-size: 1rem; font-weight: 600; text-align: center; overflow-wrap: anywhere; }
  .check {
    position: absolute;
    top: 8px;
    right: 12px;
    font-size: 1.6rem;
    font-weight: 900;
  }

  .status { text-align: center; color: var(--muted); margin: 0; min-height: 1.4em; }
  .waiting { flex: 1; display: flex; flex-direction: column; text-align: center; padding: 0 8px; }
</style>
