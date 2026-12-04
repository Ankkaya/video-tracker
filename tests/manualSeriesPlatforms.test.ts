import { flushPromises, mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createI18n } from 'vue-i18n';
import { NAutoComplete, NButton } from 'naive-ui';
import { afterEach, expect, it, vi } from 'vitest';
import SeriesAssignModal from '../src/options/components/SeriesAssignModal.vue';
import { MSG } from '../src/shared/constants';
import { applySeriesCommand, seriesGroups, SERIES_STORAGE_KEY, type SeriesCommand, type SeriesLibrary } from '../src/shared/seriesLibrary';
import type { WatchRecord } from '../src/shared/types';

vi.mock('naive-ui', async importOriginal => ({
  ...await importOriginal<typeof import('naive-ui')>(),
  useMessage: () => ({ success: vi.fn() }),
}));

// Public episode IDs from the platforms' season/album/playlist listings.
// Playback times and titles below are local inputs, independent of the live players.
const catalogs = [
  { platform: 'bilibili', name: '守护解放西', start: 1, season: 1,
    ids: '284046 284439 285087 285747 287385 288460 289140 290232 292005 292393',
    url: (id: string) => 'https://www.bilibili.com/bangumi/play/ep' + id },
  { platform: 'vqq', name: '现在就出发', start: 6, season: 4,
    ids: 'p4102wjfgcn t4103v6au5o',
    url: (id: string) => 'https://v.qq.com/x/cover/mzc002001bk7moh/' + id + '.html' },
  { platform: 'iqiyi', name: '甄嬛传满级皇后', start: 1, season: 0,
    ids: '215yr6ukfok 28zgfdyc9ng 1ychmcorkgk gflf1njhik 10hdmqduzhk 2c4ee0j7ils v9ueo4t0i4 2d4vzwdh6os oeqmpvt6so 1a3it2m71wk zzcwqs9ylg zqesz6labo uddgjzgylg 1pdkn1gf814 14g6lbu0byk hca9o6pt18 1pfc5d5cs1c 1hn8ab99098',
    url: (id: string) => 'https://www.iqiyi.com/v_' + id + '.html' },
  { platform: 'youtube', name: 'Crash Course Computer Science', start: 1, season: 0,
    ids: 'O5nskjZ_GoI LN0ucKNX0hc gI-qXk7XojA 1GSjbWt0c9M 1I5ZMmrOfnA fpnE6UAfbtU FZGugFqdr60 zltgXvg6r3k rtAlC5J1U40 nwDq4adJwzM RU1u-js7db8 l26oaHV7D40 rL8X2mlNHPM DuDz6B4cqVc 7TycxwFmdB0 O753uuutqH8 6-tKOHICqrI 26QPDBe-NB8 TQCr9RV7twk KN8YgJnShPM OtDxDvCpPL4 4RPtJ9UyHS0 7Jr0SFMQ4Rs m8i38Yq1wX4 M5BZou6C01w XIGSJshYb90 TEAtmCYYKZA 3QhU9jd03a0 AEaKrq3SpW8 guvsH5OFizE bPVaOlJ6ln0 _GzE99AmAQU',
    url: (id: string) => 'https://www.youtube.com/watch?v=' + id },
];
const pairs = catalogs.flatMap(catalog => {
  const ids = catalog.ids.trim().split(' ');
  return Array.from({ length: Math.floor(ids.length / 2) }, (_, i) => ({
    ...catalog, first: catalog.start + 2 * i, pair: ids.slice(2 * i, 2 * i + 2),
  }));
});

afterEach(() => vi.unstubAllGlobals());

it.each(pairs)('$platform: manually assign $name starting at episode $first', async ({ platform, name, first, pair, season, url }) => {
  const records: WatchRecord[] = pair.map((id, i) => ({
    id, url: url(id), title: name, episode: '正片', platform, platformName: platform,
    currentTime: 40 + i, duration: 100, progress: (40 + i) / 100, createdAt: 1, lastWatchedAt: 3 + i,
    episodeMetadata: { seriesTitle: name, season, episode: first + i + (platform === 'youtube' ? 1 : 0) },
  }));
  const before = structuredClone(records);
  let library: SeriesLibrary = { series: [], links: [] };
  const sendMessage = vi.fn(async (msg: { type: string; data: SeriesCommand }) => {
    expect(msg.type).toBe(MSG.UPDATE_SERIES_LIBRARY);
    library = applySeriesCommand(library, records, msg.data);
    return { success: true, library };
  });
  vi.stubGlobal('chrome', { storage: { local: { get: async () => ({ [SERIES_STORAGE_KEY]: library }) } }, runtime: { sendMessage } });
  const wrapper = mount(SeriesAssignModal, {
    props: { show: false, records },
    global: { plugins: [createI18n({ legacy: false, locale: 'zh-CN', messages: { 'zh-CN': { common: { cancel: '取消' } } } })],
      stubs: { NModal: { template: '<div><slot/></div>' } } },
  });
  try {
    await wrapper.setProps({ show: true });
    await flushPromises();
    const nameInput = wrapper.getComponent(NAutoComplete);
    expect(nameInput.props('value')).toBe('');
    expect(wrapper.findAllComponents(NAutoComplete)[1].props('value')).toBe(String(season || ''));
    const inputs = wrapper.findAllComponents(NAutoComplete).slice(2);
    expect(inputs.map(input => input.props('value'))).toEqual(records.map(r => String(r.episodeMetadata!.episode)));
    expect(sendMessage).not.toHaveBeenCalled();
    nameInput.vm.$emit('update:value', name);
    await nextTick();
    for (const [i, input] of inputs.entries()) input.vm.$emit('update:value', String(first + i));
    await nextTick();
    const save = wrapper.findAllComponents(NButton).at(-1)!;
    await save.trigger('click');
    await flushPromises();
    expect(wrapper.emitted('saved')).toHaveLength(1);
    const [group] = seriesGroups(library, records);
    expect(library.series).toHaveLength(1);
    expect(group.name).toBe(name);
    expect(group.episodes.map(e => [e.season, e.episode, e.records[0].url])).toEqual(
      records.map((r, i) => [season, first + i, r.url]));
    await wrapper.setProps({ show: false });
    await wrapper.setProps({ show: true, records: records.slice(0, 1) });
    await flushPromises();
    const fields = wrapper.findAllComponents(NAutoComplete);
    expect(fields[2].props('options')).toEqual([String(first), String(first + 1)]);
    expect(fields[2].props('value')).toBe(String(first));
    fields[2].vm.$emit('update:value', String(first));
    await nextTick();
    await wrapper.findAllComponents(NButton).at(-1)!.trigger('click');
    await flushPromises();
    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(library.series).toHaveLength(1);
    expect(library.links).toHaveLength(2);
    expect(records).toEqual(before);
  } finally { wrapper.unmount(); }
});
