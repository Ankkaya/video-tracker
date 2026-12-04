import { episodeHint, seasonNumber, type EpisodeMetadata } from '../../shared/episodeMetadata';

type JsonObject = Record<string, any>;
function object(value: unknown): JsonObject | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : undefined;
}
function clean(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}
function id(value: unknown) {
  return typeof value === 'number' || typeof value === 'string' ? String(value).trim() || undefined : undefined;
}
function json(text: string) {
  try { return JSON.parse(text); } catch { return undefined; }
}
function currentEpisodeSchema(url: URL) {
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    const root = json(script.textContent || '');
    const nodes = Array.isArray(root) ? root : root?.['@graph'] ?? [root];
    if (!Array.isArray(nodes)) continue;
    for (const node of nodes) {
      if (!['TVEpisode', 'Episode'].includes(node?.['@type'])) continue;
      if (node.url && new URL(node.url, url).pathname !== url.pathname) continue;
      if (object(node.partOfSeries)) return node as JsonObject;
    }
  }
}
function bangumiSeason(value: unknown, episodeId: string): JsonObject | undefined {
  const node = object(value);
  if (!node) return;
  if (node.season_id && Array.isArray(node.episodes) && node.episodes.some((ep: JsonObject) => id(ep?.id) === episodeId)) return node;
  for (const child of Object.values(node)) {
    for (const entry of Array.isArray(child) ? child : [child]) {
      const found = bangumiSeason(entry, episodeId);
      if (found) return found;
    }
  }
}
function initialState() {
  for (const script of document.querySelectorAll('script:not([src])')) {
    const text = script.textContent?.trim() || '';
    const prefix = 'window.__INITIAL_STATE__=';
    if (text.startsWith(prefix)) return object(json(text.slice(prefix.length).split(';(function')[0].replace(/;$/, '')));
  }
}
export function extractEpisodeMetadata(platform: string, href: string, title: string, episode: string): EpisodeMetadata | undefined {
  const url = new URL(href);
  if (/预告|花絮|番外|trailer|behind the scenes/i.test(title + ' ' + episode)) return;
  const schema = currentEpisodeSchema(url);
  let seriesTitle = clean(schema?.partOfSeries?.name);
  let seriesId: string | undefined = id(schema?.partOfSeries?.identifier) || clean(schema?.partOfSeries?.url);
  let seasonId: string | undefined;
  let episodeId: string | undefined;
  let number = Number(schema?.episodeNumber);
  let season = Number(schema?.partOfSeason?.seasonNumber);
  let poster = clean(schema?.partOfSeries?.image?.url ?? schema?.partOfSeries?.image);
  if (platform === 'bilibili') {
    const state = initialState();
    const ep = url.pathname.match(/\/play\/ep(\d+)/)?.[1];
    if (ep && id(state?.epInfo?.id) === ep) {
      const media = state?.mediaInfo;
      episodeId = ep;
      seasonId = id(media?.season_id);
      seriesId = id(media?.series?.series_id) || seasonId || seriesId;
      seriesTitle = clean(media?.series?.series_title) || clean(media?.season_title) || seriesTitle;
      poster = clean(media?.cover) || poster;
      number = Number(state?.epInfo?.title) || number;
    }
    if (ep && !seriesId) {
      const payload = document.getElementById('__NEXT_DATA__')?.textContent;
      const media = payload && bangumiSeason(json(payload)?.props?.pageProps, ep);
      if (media) {
        const current = media.episodes.find((item: JsonObject) => id(item.id) === ep);
        episodeId = ep;
        seasonId = id(media.season_id);
        seriesId = id(media.series?.series_id) || seasonId;
        seriesTitle = clean(media.series?.series_title) || clean(media.season_title) || clean(media.title) || seriesTitle;
        number = Number(current.title) || number;
        season = seasonNumber(clean(media.season_title) || clean(media.title)) || season;
        poster = clean(media.cover) || poster;
      }
    }
    if (ep && !seriesId) {
      const seasonLink = document.querySelector<HTMLAnchorElement>('a[href*="/bangumi/play/ss"] .media-title, .media-title a[href*="/bangumi/play/ss"], a.media-title[href*="/bangumi/play/ss"]');
      const anchor = seasonLink?.closest('a');
      seasonId = anchor?.pathname.match(/\/play\/ss(\d+)/)?.[1];
      seriesId = seasonId;
      seriesTitle = clean(seasonLink?.textContent) || seriesTitle;
      episodeId = ep;
    }
    const bv = url.pathname.match(/\/video\/(BV[\w]+)/)?.[1];
    if (bv && state?.videoData?.bvid === bv && state.videoData.pages?.length > 1) {
      seriesId = bv;
      seriesTitle = clean(state.videoData.title);
      number = Number(url.searchParams.get('p') || 1);
      episodeId = id(state.videoData.pages.find((p: JsonObject) => p.page === number)?.cid);
    }
  } else if (platform === 'vqq') {
    const match = url.pathname.match(/^\/x\/cover\/([\w]+)\/([\w]+)\.html$/);
    seriesId = match?.[1] || seriesId;
    episodeId = match?.[2];
    seriesTitle ||= clean(document.querySelector<HTMLMetaElement>('meta[name="irAlbumName" i]')?.content);
  } else if (platform === 'iqiyi') {
    const album = document.querySelector<HTMLMetaElement>('meta[name="irAlbumId" i]');
    seriesId = clean(album?.content) || seriesId;
    seriesTitle ||= clean(document.querySelector<HTMLMetaElement>('meta[name="irAlbumName" i]')?.content);
    episodeId = url.pathname.match(/\/(v_\w+)\.html$/)?.[1];
  } else if (platform === 'youtube' && !schema) {
    const list = url.searchParams.get('list');
    if (!list?.startsWith('PL')) return;
    seriesTitle = clean(document.querySelector('ytd-playlist-panel-renderer #playlist-title, ytd-playlist-panel-renderer #header-description h3')?.textContent);
    if (!seriesTitle) return;
    seriesId = list;
    episodeId = url.searchParams.get('v') || undefined;
    number = Number(url.searchParams.get('index'));
    if (!Number.isSafeInteger(number) || number < 1) return;
    season = 0;
  }
  const hint = episodeHint(title, episode);
  seriesTitle ||= hint?.seriesTitle || '';
  number = Number.isSafeInteger(number) && number > 0 ? number : hint?.episode ?? 0;
  if (!seriesTitle || !Number.isSafeInteger(number) || number < 1) return;
  poster ||= clean(document.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content);
  return { seriesTitle, seriesId, episode: number, season: Number.isSafeInteger(season) && season >= 0 ? season : hint?.season || seasonNumber(seriesTitle),
    part: hint?.part, poster: /^https?:\/\//i.test(poster) ? poster : undefined, seasonId, episodeId };
}
