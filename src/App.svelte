<script>
  import { router } from './lib/router.svelte.js';
  import Present from './routes/Present.svelte';
  import Host from './routes/Host.svelte';
  import Join from './routes/Join.svelte';

  const views = { present: Present, host: Host, join: Join };
  const View = $derived(views[router.route]);

  const TITLES = { present: 'Presenter', host: 'Host', join: 'Join' };
  $effect(() => {
    document.title = `${TITLES[router.route]} · Quiz`;
  });
</script>

<View />
