import { onUnmounted, ref, shallowRef, watch } from 'vue';

/** Commit filters together after typing settles; retain current results while pending. */
export function useDebouncedQuery<T>(read: () => T, delay = 200) {
  const applied = shallowRef(read());
  const querying = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  function refresh() {
    clearTimeout(timer);
    querying.value = true;
    timer = setTimeout(() => {
      applied.value = read();
      querying.value = false;
    }, delay);
  }
  watch(read, refresh, { deep: true });
  onUnmounted(() => clearTimeout(timer));
  return { applied, querying, refresh };
}
