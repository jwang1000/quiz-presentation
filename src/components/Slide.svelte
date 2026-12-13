<script>
  import ContentSlide from './ContentSlide.svelte';
  import IntroSlide from './IntroSlide.svelte';
  import QuestionSlide from './QuestionSlide.svelte';
  import LeaderboardSlide from './LeaderboardSlide.svelte';
  import { questions } from '../lib/slides.js';

  let { slide, ...rest } = $props();

  const number = $derived(questions.indexOf(slide.question ?? slide) + 1);
</script>

{#if slide.type === 'content'}
  <ContentSlide {slide} people={rest.people} />
{:else if slide.type === 'intro'}
  <IntroSlide {slide} {number} total={questions.length} />
{:else if slide.type === 'question'}
  <QuestionSlide {slide} {number} total={questions.length} {...rest} />
{:else if slide.type === 'leaderboard'}
  <LeaderboardSlide {slide} {...rest} />
{/if}
