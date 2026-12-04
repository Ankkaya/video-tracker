import { mount } from '@vue/test-utils';
import { defineComponent, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedQuery } from '../src/options/composables/useDebouncedQuery';
afterEach(() => vi.useRealTimers());
describe('query feedback', () => {
  it('shows loading when resetting unchanged filters', async () => {
    vi.useFakeTimers();
    let state!: ReturnType<typeof useDebouncedQuery<string>>;
    const wrapper = mount(defineComponent({ setup() { state=useDebouncedQuery(()=>''); return ()=>null; } }));
    state.refresh();
    expect(state.querying.value).toBe(true);
    await vi.advanceTimersByTimeAsync(200);
    expect(state.querying.value).toBe(false);
    expect(state.applied.value).toBe('');
    wrapper.unmount();
  });
  it('keeps results while typing, commits only latest filters, clears feedback and cancels on unmount', async () => {
    vi.useFakeTimers();
    const text = ref('');
    let state!: ReturnType<typeof useDebouncedQuery<{ query: string }>>;
    const wrapper = mount(defineComponent({ setup() { state=useDebouncedQuery(()=>({query:text.value})); return ()=>null; } }));
    text.value='a';await nextTick();expect(state.querying.value).toBe(true);expect(state.applied.value.query).toBe('');
    await vi.advanceTimersByTimeAsync(100);text.value='ab';await nextTick();await vi.advanceTimersByTimeAsync(100);
    expect(state.applied.value.query).toBe('');await vi.advanceTimersByTimeAsync(100);
    expect(state.applied.value.query).toBe('ab');expect(state.querying.value).toBe(false);
    text.value='cancelled';await nextTick();wrapper.unmount();await vi.advanceTimersByTimeAsync(300);
    expect(state.applied.value.query).toBe('ab');
  });
});
