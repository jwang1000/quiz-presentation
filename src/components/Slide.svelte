<script>
  import ContentSlide from './ContentSlide.svelte';
  import QuestionSlide from './QuestionSlide.svelte';
  import LeaderboardSlide from './LeaderboardSlide.svelte';
  import { questions } from '../lib/slides.js';

  let { slide, ...rest } = $props();

  const number = $derived(slide.type === 'question' ? questions.indexOf(slide) + 1 : 0);
</script>

{#if slide.type === 'content'}
  <ContentSlide {slide} />
{:else if slide.type === 'question'}
  <QuestionSlide {slide} {number} total={questions.length} {...rest} />
{:else if slide.type === 'leaderboard'}
  <LeaderboardSlide {slide} {...rest} />
{/if}
