import { describe, expect, it } from 'vitest';
import type { WatchRecord } from '../src/shared/types';
import { applySeriesCommand, seriesGroups, seriesRecordKey, type SeriesLibrary } from '../src/shared/seriesLibrary';
import { buildRecordResumeUrl } from '../src/shared/resume';

// Public-page URLs observed during compatibility checks. YouTube is a URL fixture:
// its live watch page did not load in the test environment.
const sources = [
  { platform: 'bilibili', url: 'https://www.bilibili.com/bangumi/play/ep5580221', title: '守护解放西·传承季第1集', episode: '正片' },
  { platform: 'vqq', url: 'https://v.qq.com/x/cover/mzc002001bk7moh/t4103v6au5o.html', title: '第7期上：泰国限定皮肤上线', episode: '正片' },
  { platform: 'iqiyi', url: 'https://www.iqiyi.com/v_1nr4hld35f4.html', title: '《打歌2026·X舞台》第10期', episode: '正片' },
  { platform: 'youtube', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', title: 'YouTube URL fixture', episode: '正片' },
];
function makeRecord(source: typeof sources[number], index: number): WatchRecord {
  return { ...source, id: String(index), platformName: source.platform, currentTime: 45 + index, duration: 300, progress: .15, createdAt: 1, lastWatchedAt: 100 + index };
}
describe('series compatibility with platform records (offline)', () => {
  it.each(sources)('$platform: manual assignment retains source identity and resume position', source => {
    const record = makeRecord(source, 0), original = structuredClone(record);
    const library = applySeriesCommand({ series: [], links: [] }, [record], {
      action: 'assign', name: 'Compatibility test', season: 1, entries: [{ recordId: record.id, episode: 1 }],
    });
    const group = seriesGroups(library, [record])[0];
    expect(group.episodes[0].records[0]).toEqual(original);
    const resumed = new URL(buildRecordResumeUrl(record));
    expect(resumed.searchParams.get(source.platform === 'vqq' ? 'start' : 't')).toBe('45');
    expect(seriesRecordKey({ ...record, url: resumed.toString() })).toBe(seriesRecordKey(record));
  });
  it('combines four sources of one episode without copying playback positions', () => {
    const records = sources.map(makeRecord);
    const before = structuredClone(records);
    let library: SeriesLibrary = { series: [], links: [] };
    for (const record of records) library = applySeriesCommand(library, records, {
      action: 'assign', name: 'Shared collection', season: 2, entries: [{ recordId: record.id, episode: 1 }],
    });
    const [series] = seriesGroups(library, records);
    expect(series.episodes).toHaveLength(1);
    expect(series.episodes[0].records).toHaveLength(4);
    expect(new Set(series.episodes[0].records.map(r => r.currentTime)).size).toBe(4);
    expect(records).toEqual(before);
  });
  it('keeps Bilibili P1 and P2 distinct even with the same BV identifier', () => {
    const one = { ...makeRecord(sources[0], 0), url: 'https://www.bilibili.com/video/BV1jKsq6cEEP?p=1', episode: '正片' };
    const two = { ...one, id: '1', url: 'https://www.bilibili.com/video/BV1jKsq6cEEP?p=2', episode: 'P2' };
    const records = [one, two];
    const library = applySeriesCommand({ series: [], links: [] }, records, { action: 'assign', name: 'Multipart', season: 0, entries: [{ recordId: one.id, episode: 1 }, { recordId: two.id, episode: 2 }] });
    expect(seriesGroups(library, records)[0].episodes).toHaveLength(2);
    expect(seriesRecordKey(one)).not.toBe(seriesRecordKey(two));
  });
});
