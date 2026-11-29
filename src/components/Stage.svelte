<script>
  // A 16:9 box. Children size text with `cqw` (container query units) so
  // slides look identical at any size.
  //   inline=false (default): fills the viewport, letterboxed (presenter screen)
  //   inline=true: fills the width of its parent (previews on the host panel)
  let { children, inline = false } = $props();
</script>

{#if inline}
  <div class="stage inline">
    {@render children()}
  </div>
{:else}
  <div class="viewport">
    <div class="stage">
      {@render children()}
    </div>
  </div>
{/if}

<style>
  .viewport {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    background: #020617;
  }
  .stage {
    width: min(100vw, calc(100vh * 16 / 9));
    aspect-ratio: 16 / 9;
    container-type: size;
    background: var(--bg);
    position: relative;
    overflow: hidden;
  }
  .stage.inline {
    width: 100%;
    border-radius: 8px;
    outline: 1px solid #334155;
  }
</style>
