import { beforeEach, describe, expect, it } from 'vitest';
import { extractEpisodeMetadata } from '../src/content/adapters/episodeMetadata';
import { applySeriesCommand, seriesGroups, type SeriesLibrary } from '../src/shared/seriesLibrary';
import type { WatchRecord } from '../src/shared/types';

beforeEach(() => { document.head.innerHTML = ''; document.body.innerHTML = ''; });
describe('platform collection evidence', () => {
  it('matches Bilibili episode state to the current URL', () => {
    document.head.innerHTML = '<script>window.__INITIAL_STATE__={"epInfo":{"id":12,"title":"3"},"mediaInfo":{"season_title":"节目第二季","season_id":42}}</script>';
    expect(extractEpisodeMetadata('bilibili','https://www.bilibili.com/bangumi/play/ep12','节目第二季','正片')).toMatchObject({ seriesId:'42', season:2, episode:3 });
    expect(extractEpisodeMetadata('bilibili','https://www.bilibili.com/bangumi/play/ep13','节目','正片')).toBeUndefined();
  });
  it('uses album metadata on iQIYI and explicit playlist positions on YouTube', () => {
    document.head.innerHTML = '<meta name="irAlbumId" content="album"><meta name="irAlbumName" content="节目">';
    expect(extractEpisodeMetadata('iqiyi','https://www.iqiyi.com/v_test.html','第2集','正片')).toMatchObject({seriesId:'album',episode:2});
    document.body.innerHTML = '<ytd-playlist-panel-renderer><span id="playlist-title">Playlist</span></ytd-playlist-panel-renderer>';
    expect(extractEpisodeMetadata('youtube','https://www.youtube.com/watch?v=x&list=PLxx&index=4','Video','正片')).toMatchObject({seriesId:'PLxx',season:0,episode:4});
    expect(extractEpisodeMetadata('youtube','https://www.youtube.com/watch?v=x','Video','正片')).toBeUndefined();
  });
  it('uses the episode numbers confirmed in a batch assignment', () => {
    const records = ['上','下'].map((part,i) => {
      const url = 'https://v.qq.com/x/cover/abc/v'+i+'.html';
      const title = '节目第二季 第7期'+part;
      return { id:String(i), platform:'vqq', url, title, episode:'正片', lastWatchedAt:1 } as WatchRecord;
    });
    const empty: SeriesLibrary = {series:[],links:[]};
    expect(seriesGroups(empty, records)).toEqual([]);
    const assigned = applySeriesCommand(empty, records, {
      action: 'assign', name: '节目', season: 2,
      entries: records.map((record, index) => ({ recordId: record.id, episode: index + 1 })),
    });
    expect(seriesGroups(assigned, records)[0].episodes.map(e => e.episode)).toEqual([1, 2]);
  });
});
