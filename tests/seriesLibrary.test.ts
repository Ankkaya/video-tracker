import { describe, expect, it } from 'vitest';
import {
  applySeriesCommand,
  episodeNumber,
  seriesGroups,
  seriesRecordKey,
  type SeriesLibrary,
} from '../src/shared/seriesLibrary';
import type { WatchRecord } from '../src/shared/types';
const record = (
  id: string,
  platform = 'youtube',
  completed = false,
): WatchRecord => ({
  id,
  platform,
  platformName: platform,
  url: `https://www.youtube.com/watch?v=${id}`,
  title: 'Show',
  episode: '第 2 集',
  currentTime: 20,
  duration: 100,
  progress: 0.2,
  lastWatchedAt: 100,
  createdAt: 1,
  completed,
});
const empty = (): SeriesLibrary => ({ series: [], links: [] });
const assign = (
  l: SeriesLibrary,
  records: WatchRecord[],
  name: string,
  ids: string[],
  season = 1,
  episode = 2,
) =>
  applySeriesCommand(l, records, {
    action: 'assign',
    name,
    season,
    entries: ids.map((recordId) => ({ recordId, episode })),
  });
describe('series library', () => {
  it('creates only with existing records, atomically validates and preserves playback', () => {
    const records = [record('a')];
    const before = structuredClone(records);
    const source = empty();
    expect(() => assign(source, records, 'New', ['a', 'missing'])).toThrow();
    expect(source).toEqual(empty());
    expect(() => assign(source, records, 'New', [], 1)).toThrow();
    const library = assign(source, records, 'New', ['a']);
    expect(library.series).toHaveLength(1);
    expect(records).toEqual(before);
  });
  it('groups sources by season and episode, counts a completed source once', () => {
    const records = [record('a'), record('b', 'bilibili', true), record('c')];
    let l = assign(empty(), records, 'Show', ['a', 'b']);
    l = assign(l, records, 'show', ['c'], 2);
    const [s] = seriesGroups(l, records);
    expect(l.series).toHaveLength(1);
    expect(s.episodes).toHaveLength(2);
    expect(s.episodes[0].records).toHaveLength(2);
    expect(s.completed).toBe(1);
    expect(s.seasons).toEqual([1, 2]);
  });
  it('keeps independent memberships and removes only the selected membership', () => {
    const records = [record('a')];
    let l = assign(empty(), records, 'Old', ['a']);
    l = assign(l, records, 'New', ['a']);
    l = assign(l, records, 'New', ['a'], 3, 5);
    expect(l.links.map(link => [link.season, link.episode])).toEqual([[1, 2], [3, 5]]);
    l = applySeriesCommand(l, records, { action: 'remove', seriesId: l.series[0].id, keys: records.map(seriesRecordKey) });
    expect(l.links).toHaveLength(1);
    expect(l.series.map((s) => s.name)).toEqual(['Old', 'New']);
    expect(seriesGroups(l, []).map(group => group.episodes)).toEqual([[], []]);
  });
  it('merges sources and removes membership without deleting records', () => {
    const records = [record('a'), record('b')];
    let l = assign(empty(), records, 'One', ['a']);
    l = assign(l, records, 'Two', ['a', 'b']);
    l = applySeriesCommand(l, records, {
      action: 'merge',
      source: l.series[1].id,
      target: l.series[0].id,
    });
    expect(seriesGroups(l, records)[0].episodes[0].records).toHaveLength(2);
    l = applySeriesCommand(l, records, {
      action: 'remove',
      seriesId: l.series[0].id,
      keys: records.map(seriesRecordKey),
    });
    expect(l.links).toEqual([]);
    expect(seriesGroups(l, records)).toMatchObject([{ name: 'One', episodes: [] }]);
    expect(assign(l, records, 'One', ['a']).series[0].id).toBe(l.series[0].id);
    expect(records).toHaveLength(2);
  });
  it('edits all sources of one episode only in the selected series', () => {
    const records = [record('a'), record('b')];
    let library = assign(empty(), records, 'One', ['a', 'b']);
    library = assign(library, records, 'Two', ['a']);
    const command = { action: 'editEpisode' as const, keys: records.map(seriesRecordKey),
      seriesId: library.series[0].id, season: 6, episode: 3 };
    library = applySeriesCommand(library, records, command);
    expect(library.links.map(l => [l.season, l.episode])).toEqual([[6, 3], [6, 3], [1, 2]]);
    library = applySeriesCommand(library, records, { ...command, season: 0, episode: null });
    expect(library.links.map(l => l.episode)).toEqual([null, null, 2]);
  });
  it('survives record ID changes and playback updates', () => {
    const r = record('a'),
      l = assign(empty(), [r], 'Show', ['a']);
    expect(
      seriesGroups(l, [
        { ...r, id: 'synced-id', currentTime: 70, progress: 0.7 },
      ])[0].episodes[0].records[0].currentTime,
    ).toBe(70);
  });
  it('requires valid episode numbering, does not guess unknown titles', () => {
    expect(episodeNumber(record('a'))).toBe(2);
    expect(episodeNumber({ ...record('a'), episode: 'P2' })).toBe(2);
    expect(episodeNumber({ ...record('a'), episode: 'P1' })).toBe(1);
    expect(episodeNumber({ ...record('a'), episode: 'P0' })).toBeNull();
    expect(episodeNumber({ ...record('a'), episode: '正片' })).toBeNull();
    expect(() => assign(empty(), [record('a')], 'Bad', ['a'], 0, 0)).toThrow();
  });
  it('rejects unsafe poster URLs and invalid merges', () => {
    const records = [record('a')],
      l = assign(empty(), records, 'Show', ['a']);
    expect(() =>
      applySeriesCommand(l, records, {
        action: 'edit',
        id: l.series[0].id,
        name: 'Show',
        year: '',
        poster: 'javascript:alert(1)',
      }),
    ).toThrow();
    expect(() =>
      applySeriesCommand(l, records, {
        action: 'merge',
        source: 'missing',
        target: l.series[0].id,
      }),
    ).toThrow();
  });
});

it.each([null, 12])('keeps unnumbered records separate in season %s', season => {
  const records = [record('a'), record('b')];
  const library = applySeriesCommand(empty(), records, {
    action: 'assign', name: 'Collection', season,
    entries: records.map(r => ({ recordId: r.id, episode: null })),
  });
  const [group] = seriesGroups(library, records);
  expect(group.seasons).toEqual([season ?? 0]);
  expect(group.episodes.map(e => e.records.map(r => r.id))).toEqual([['a'], ['b']]);
});
