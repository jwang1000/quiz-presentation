<script>
  import { OPTION_LETTERS, imageUrl } from '../lib/slides.js';

  // q: runtime state from the session ({ state, answered, counts, ... }); {}
  //    when not live (local mode, "next up" preview).
  // secondsLeft: countdown for an open timed question, else null.
  let { slide, number, total, q = {}, playerCount = 0, secondsLeft = null } = $props();

  // Long questions or answers get smaller text so everything fits the slide.
  const longest = $derived(Math.max(...slide.options.map((o) => o.length)));
  const size = $derived(
    longest > 60 ? 'small' : longest > 28 || slide.prompt.length > 110 ? 'medium' : ''
  );

  const revealed = $derived(q.state === 'revealed');
  const counts = $derived(q.counts ?? []);
  const totalAnswers = $derived(counts.reduce((a, b) => a + (b ?? 0), 0));
  const pct = (i) => (totalAnswers ? Math.round(((counts[i] ?? 0) / totalAnswers) * 100) : 0);
</script>

<div class="question {size}">
  <div class="top">
    <div class="meta">Question {number} of {total}</div>
    {#if q.state === 'open' && secondsLeft !== null}
      <div class="timer" class:urgent={secondsLeft <= 5} aria-label="{secondsLeft} seconds left">
        {secondsLeft}
      </div>
    {:else if q.state === 'open'}
      <div class="pill">Answers open</div>
    {:else if q.state === 'closed'}
      <div class="pill closed">{q.timeLimit ? "Time's up!" : 'Answers closed'}</div>
    {/if}
  </div>

  <div class="middle" class:has-image={slide.image}>
    <h1>{slide.prompt}</h1>
    {#if slide.image}
      <img src={imageUrl(slide.image)} alt={slide.imageAlt ?? ''} />
    {/if}
  </div>

  <div class="options" class:revealed>
    {#each slide.options as opt, i}
      {@const correct = i === slide.correct}
      <div
        class="option"
        class:correct={revealed && correct}
        class:dim={revealed && !correct}
        style="--c: var(--opt-{OPTION_LETTERS[i].toLowerCase()}); --pct: {pct(i)}%"
      >
        {#if revealed}<div class="bar" aria-hidden="true"></div>{/if}
        <span class="letter">{OPTION_LETTERS[i]}</span>
        <span class="text">{opt}</span>
        {#if revealed}
          <span class="count">
            {#if correct}<span class="tick" aria-label="Correct answer">✓</span>{/if}
            {counts[i] ?? 0}
          </span>
        {/if}
      </div>
    {/each}
  </div>

  {#if q.state === 'open' || q.state === 'closed'}
    <div class="answered">{q.answered ?? 0} / {playerCount} answered</div>
  {:else if revealed}
    <div class="answered">
      {totalAnswers}
      {totalAnswers === 1 ? 'answer' : 'answers'} · {pct(slide.correct)}% correct
    </div>
  {/if}
</div>

<style>
  .question {
    height: 100%;
    padding: 4cqw 6cqw 3cqw;
    display: flex;
    flex-direction: column;
    gap: 2.5cqw;
  }
  .top { display: flex; justify-content: space-between; align-items: center; min-height: 6cqw; }
  .meta { font-size: 1.8cqw; color: var(--muted); text-transform: uppercase; letter-spacing: 0.1em; }

  .timer {
    width: 6.5cqw;
    height: 6.5cqw;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 3cqw;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    border: 0.5cqw solid var(--accent);
  }
  .timer.urgent { border-color: var(--wrong); color: var(--wrong); }
  .pill {
    font-size: 1.6cqw;
    padding: 0.6cqw 1.5cqw;
    border-radius: 999px;
    background: var(--surface);
    border: 1px solid var(--accent);
  }
  .pill.closed { border-color: var(--muted); color: var(--muted); }

  .middle { flex: 1; min-height: 0; display: flex; align-items: center; gap: 4cqw; }
  h1 { font-size: 4.2cqw; margin: 0; line-height: 1.15; }
  .has-image h1 { flex: 1; font-size: 3.6cqw; }
  .middle img { max-width: 45%; max-height: 100%; object-fit: contain; border-radius: 1cqw; }

  .options { display: grid; grid-template-columns: 1fr 1fr; gap: 2cqw; }
  .option {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 2cqw;
    padding: 2.2cqw 2.5cqw;
    border-radius: 1.2cqw;
    background: color-mix(in srgb, var(--c) 22%, var(--surface));
    border-left: 1cqw solid var(--c);
    font-size: 2.8cqw;
    transition: opacity 0.3s;
  }
  .medium h1 { font-size: 3.5cqw; }
  .medium .option { font-size: 2.2cqw; padding: 1.5cqw 2cqw; }
  .small { gap: 1.5cqw; }
  .small h1 { font-size: 3.2cqw; }
  .small .options { gap: 1.5cqw; }
  .small .option { font-size: 1.9cqw; padding: 1.2cqw 1.8cqw; gap: 1.5cqw; }
  .small .letter { width: 3.6cqw; height: 3.6cqw; }
  .options.revealed .option { background: var(--surface); }
  .bar {
    position: absolute;
    inset: 0 auto 0 0;
    width: var(--pct);
    background: color-mix(in srgb, var(--c) 45%, var(--surface));
    animation: grow 0.8s ease-out;
  }
  @keyframes grow { from { width: 0; } }
  .letter, .text, .count { position: relative; }
  .letter {
    font-weight: 800;
    width: 4.5cqw;
    height: 4.5cqw;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--c);
    color: #0b1020;
    flex-shrink: 0;
  }
  .text { flex: 1; min-width: 0; }
  .count {
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    display: flex;
    align-items: center;
    gap: 1cqw;
  }
  .option.correct { outline: 0.35cqw solid var(--correct); outline-offset: -0.35cqw; }
  .option.dim { opacity: 0.45; }
  .tick {
    width: 3.6cqw;
    height: 3.6cqw;
    border-radius: 50%;
    background: var(--correct);
    color: #052e16;
    display: grid;
    place-items: center;
    font-size: 2.2cqw;
  }

  .answered {
    text-align: center;
    font-size: 1.8cqw;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
</style>
