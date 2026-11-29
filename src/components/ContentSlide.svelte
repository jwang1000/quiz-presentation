<script>
  import { renderSVG } from 'uqr';
  import { imageUrl } from '../lib/slides.js';
  let { slide } = $props();
  const joinUrl = `${location.origin}${location.pathname}#/join`;
  // Dark-on-white with a quiet zone so phone cameras pick it up reliably.
  const qrSvg = renderSVG(joinUrl, { border: 2, ecc: 'M' });
  const joinLabel = joinUrl.replace(/^https?:\/\//, '');

  const hasText = $derived(!!(slide.body || slide.bullets));
  // Layouts: title-only (centered) | text | text + image/QR (side by side) |
  // image (title above, large image). A join QR code takes the image's place.
  const hasMedia = $derived(!!(slide.image || slide.showJoinQR));
  const layout = $derived(
    hasMedia ? (hasText || slide.showJoinQR ? 'split' : 'image') : hasText ? 'text' : 'title-only'
  );
</script>

<div class="content {layout}">
  <div class="text">
    {#if slide.title}<h1>{slide.title}</h1>{/if}

    {#if slide.body}
      <p class="body">{slide.body}</p>
    {/if}

    {#if slide.bullets}
      <ul>
        {#each slide.bullets as b}<li>{b}</li>{/each}
      </ul>
    {/if}

    {#if slide.showJoinQR}
      <div class="join">{joinLabel}</div>
    {/if}
  </div>

  {#if slide.showJoinQR}
    <div class="qr" aria-label="QR code to join: {joinUrl}" role="img">{@html qrSvg}</div>
  {:else if slide.image}
    <div class="media">
      <img src={imageUrl(slide.image)} alt={slide.imageAlt ?? ''} />
    </div>
  {/if}
</div>

<style>
  .content {
    height: 100%;
    padding: 6cqw 8cqw;
    display: grid;
    gap: 4cqw;
  }
  .text {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2.5cqw;
    min-width: 0;
  }

  .title-only { place-items: center; text-align: center; }
  .title-only h1 { font-size: 7cqw; }

  .split { grid-template-columns: 1fr 1fr; align-items: center; }
  .split h1 { font-size: 4.5cqw; }

  .image { grid-template-rows: auto minmax(0, 1fr); padding-top: 4cqw; padding-bottom: 4cqw; gap: 2.5cqw; }
  .image .text { align-items: center; }
  .image h1 { font-size: 4.5cqw; }

  h1 { font-size: 5.5cqw; margin: 0; line-height: 1.1; }
  .body { font-size: 2.6cqw; margin: 0; color: var(--muted); }
  ul { font-size: 2.6cqw; margin: 0; padding-left: 1.2em; display: grid; gap: 1cqw; }

  /* The image fills a fixed box with object-fit so it can never overflow,
     whatever its intrinsic size (SVGs without width/height included). */
  .media { position: relative; min-height: 0; height: 100%; }
  .split .media { height: 70cqh; }
  .media img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .qr {
    justify-self: center;
    width: min(100%, 60cqh);
    aspect-ratio: 1;
    background: white;
    border-radius: 1.5cqw;
    padding: 1cqw;
  }
  .qr :global(svg) { display: block; width: 100%; height: 100%; }
  .join {
    align-self: flex-start;
    font-size: 2cqw;
    overflow-wrap: anywhere;
    font-family: ui-monospace, monospace;
    background: var(--surface);
    padding: 1cqw 2cqw;
    border-radius: 1cqw;
  }
</style>
