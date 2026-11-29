<script>
  // entries: standings() rows [{ uid, name, score, correct, rank }], best first.
  let { slide, entries = [] } = $props();

  const SHOW = 10;
  const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };
  const top = $derived(entries.slice(0, SHOW));
  const best = $derived(Math.max(1, entries[0]?.score ?? 0));
</script>

<div class="board">
  <h1>{slide.title ?? 'Leaderboard'}</h1>

  {#if entries.length === 0}
    <p class="empty">Scores will appear here once people join and answer.</p>
  {:else}
    <ol>
      {#each top as e (e.uid)}
        <li class:podium={e.rank <= 3 && e.score > 0}>
          <span class="rank">
            {#if e.score > 0 && MEDALS[e.rank]}{MEDALS[e.rank]}{:else}{e.rank}{/if}
          </span>
          <span class="name">{e.name}</span>
          <span class="bar-wrap" aria-hidden="true">
            <span class="bar" style="width: {(e.score / best) * 100}%"></span>
          </span>
          <span class="correct">{e.correct} ✓</span>
          <span class="score">{e.score.toLocaleString()}</span>
        </li>
      {/each}
    </ol>
    {#if entries.length > SHOW}
      <p class="more">+ {entries.length - SHOW} more</p>
    {/if}
  {/if}
</div>

<style>
  .board {
    height: 100%;
    padding: 2.5cqw 12cqw 2cqw;
    display: flex;
    flex-direction: column;
    gap: 1.4cqw;
  }
  h1 { font-size: 3.6cqw; margin: 0; text-align: center; line-height: 1.2; }
  .empty { font-size: 2.4cqw; color: var(--muted); text-align: center; margin: auto 0; }
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5cqw; }
  li {
    display: grid;
    grid-template-columns: 4.5cqw minmax(0, 1.2fr) minmax(0, 1fr) 6cqw 9cqw;
    align-items: center;
    gap: 1.5cqw;
    font-size: 1.85cqw;
    line-height: 1.25;
    background: var(--surface);
    padding: 0.45cqw 2cqw;
    border-radius: 0.8cqw;
    animation: slide-in 0.4s ease-out backwards;
  }
  li:nth-child(2) { animation-delay: 0.04s; }
  li:nth-child(3) { animation-delay: 0.08s; }
  li:nth-child(n + 4) { animation-delay: 0.12s; }
  @keyframes slide-in { from { opacity: 0; transform: translateX(-2cqw); } }
  li.podium { background: color-mix(in srgb, var(--accent) 28%, var(--surface)); font-weight: 700; }
  .rank { color: var(--muted); text-align: center; font-variant-numeric: tabular-nums; }
  .podium .rank { color: var(--text); font-size: 2.1cqw; line-height: 1; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar-wrap { height: 1cqw; background: color-mix(in srgb, var(--muted) 15%, transparent); border-radius: 1cqw; overflow: hidden; }
  .bar { display: block; height: 100%; background: var(--accent); border-radius: 1cqw; animation: grow 0.8s ease-out; }
  @keyframes grow { from { width: 0; } }
  .correct { color: var(--muted); font-size: 1.5cqw; text-align: right; font-weight: 400; }
  .score { text-align: right; font-variant-numeric: tabular-nums; }
  .more { text-align: center; color: var(--muted); font-size: 1.6cqw; margin: 0; }
</style>
