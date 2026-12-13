<script>
  // "Get ready" slide: the prompt alone, shown before its question opens.
  let { slide, number, total } = $props();
</script>

<div class="intro">
  <div class="meta">Question {number} of {total}</div>
  <h1 class:long={slide.question.prompt.length > 110}>{slide.question.prompt}</h1>
  <p class="ready">Get your phones ready…</p>
</div>

<style>
  .intro {
    height: 100%;
    padding: 5cqw 8cqw;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4cqw;
    text-align: center;
  }
  .meta { font-size: 2.2cqw; color: var(--muted); text-transform: uppercase; letter-spacing: 0.1em; }
  h1 { font-size: 5cqw; margin: 0; line-height: 1.2; text-wrap: balance; }
  h1.long { font-size: 4.2cqw; }
  .ready { font-size: 2.2cqw; margin: 0; color: var(--muted); }
</style>
