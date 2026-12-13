<script>
  // Name chips for joined participants, newest first so someone who has just
  // joined always sees their name, even when the list is long.
  //   people: [{ uid, name, joinedAt }], oldest first (see joinedPeople())
  //   meUid:  highlights this participant (phones)
  //   max:    names shown before "+N more"
  // Sizes are in em, so the parent sets the scale with font-size.
  let { people, meUid = null, max = 24 } = $props();

  const ordered = $derived.by(() => {
    const newestFirst = [...people].reverse();
    if (!meUid) return newestFirst;
    return [
      ...newestFirst.filter((p) => p.uid === meUid),
      ...newestFirst.filter((p) => p.uid !== meUid),
    ];
  });
  const hidden = $derived(Math.max(0, people.length - max));
</script>

<ul>
  {#each ordered.slice(0, max) as p (p.uid)}
    <li class:me={p.uid === meUid}>{p.name}{p.uid === meUid ? ' (you)' : ''}</li>
  {/each}
  {#if hidden > 0}<li class="more">+{hidden} more</li>{/if}
</ul>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4em;
  }
  li {
    padding: 0.2em 0.8em;
    border-radius: 999px;
    background: var(--surface);
    border: 1px solid #334155;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    animation: pop 0.35s ease-out;
  }
  li.me { border-color: var(--correct); font-weight: 700; }
  li.more { background: none; border-color: transparent; color: var(--muted); }
  @keyframes pop { from { opacity: 0; transform: scale(0.7); } }
</style>
