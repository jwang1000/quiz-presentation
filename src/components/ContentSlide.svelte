<script>
  import PeopleList from './PeopleList.svelte';
  import { renderSVG } from 'uqr';
  import { imageUrl } from '../lib/slides.js';
  // people: joined participants, listed on join (QR) slides while the session
  // is live; undefined hides the list (local mode, "next up" preview).
  let { slide, people } = $props();
  const joinUrl = `${location.origin}${location.pathname}#/join`;
  // Dark-on-white with a quiet zone so phone cameras pick it up reliably.
  const qrSvg = renderSVG(joinUrl, { border: 2, ecc: 'M' });
  const joinLabel = joinUrl.replace(/^https?:\/\//, '');

  const hasText = $derived(!!(slide.body || slide.bullets));
  // Layouts: title-only (centered) | text | text + image or QR (side by side) |
  // image (title above, large image) | both (text and QR left, image right).
  const hasMedia = $derived(!!(slide.image || slide.showJoinQR));
  const layout = $derived.by(() => {
    if (slide.image && slide.showJoinQR) return 'both';
    if (hasMedia) return hasText || slide.showJoinQR ? 'split' : 'image';
    return hasText ? 'text' : 'title-only';
  });
  const showPeople = $derived(!!(slide.showJoinQR && people));
</script>

<div class="content {layout}" class:with-people={showPeople}>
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

  {#if slide.image}
    <div class="media">
      <img src={imageUrl(slide.image)} alt={slide.imageAlt ?? ''} />
    </div>
  {/if}
  {#if slide.showJoinQR}
    <div class="qr-box">
      <div class="qr" aria-label="QR code to join: {joinUrl}" role="img">{@html qrSvg}</div>
    </div>
  {/if}

  {#if showPeople}
    <div class="people">
      <div class="people-label">
        {people.length === 0 ? 'Waiting for people to join…' : `${people.length} joined`}
      </div>
      <PeopleList {people} />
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

  /* QR code under the text on the left; large image on the right. The QR row has
     a minimum height so the code stays scannable when there is a lot of text. */
  .both {
    grid-template-columns: 5fr 7fr;
    grid-template-rows: auto minmax(22cqh, 1fr);
    padding: 3.5cqw 6cqw;
    gap: 2cqw 4cqw;
  }
  .both .text { gap: 1.2cqw; }
  .both .qr-box { grid-area: 2 / 1; max-height: 40cqh; place-items: center start; }
  .both .media { grid-area: 1 / 2 / 3 / 3; }
  .both h1 { font-size: 4cqw; }
  .both .body { font-size: 1.85cqw; }
  .both ul { font-size: 1.85cqw; gap: 0.4cqw; }

  /* Participant names get a full-width strip along the bottom. */
  .with-people { padding-top: 3.5cqw; padding-bottom: 3.5cqw; row-gap: 2cqw; }
  .split.with-people { grid-template-rows: minmax(0, 1fr) auto; }
  .both.with-people { grid-template-rows: auto minmax(22cqh, 1fr) auto; }
  .people { grid-column: 1 / -1; font-size: 1.5cqw; }
  .people-label { color: var(--muted); margin-bottom: 0.6cqw; }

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

  /* The QR stays the largest square that fits the space it is given. */
  .qr-box {
    container-type: size;
    display: grid;
    place-items: center;
    min-height: 0;
    height: 100%;
  }
  .split .qr-box { max-height: 60cqh; }
  .qr {
    width: min(100cqw, 100cqh);
    aspect-ratio: 1;
    background: white;
    border-radius: 3cqmin;
    padding: 2cqmin;
  }
  .qr :global(svg) { display: block; width: 100%; height: 100%; }
  .join {
    align-self: flex-start;
    font-size: 1.5cqw;
    overflow-wrap: anywhere;
    font-family: ui-monospace, monospace;
    background: var(--surface);
    padding: 1cqw 2cqw;
    border-radius: 1cqw;
  }
</style>
