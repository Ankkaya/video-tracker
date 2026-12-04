import type { WatchRecord } from './types';
import { legacyEpisode } from './episodeMetadata';
import { videoIdentity } from './videoIdentity';
import { isRecordCompleted } from './watchStatus';

export const SERIES_STORAGE_KEY = 'video_tracker_series_library';
export interface Series {
  id: string;
  name: string;
  year: string;
  poster: string;
}
export interface SeriesLink {
  part?: string;
  seasonId?: string;
  key: string;
  seriesId: string;
  season: number;
  episode: number | null;
}
export interface SeriesLibrary {
  series: Series[];
  links: SeriesLink[];
}
export type SeriesCommand =
  | {
      action: 'assign';
      name: string;
      season?: number | null;
      entries: { recordId: string; episode?: number | null }[];
    }
  | { action: 'edit'; id: string; name: string; year: string; poster: string }
  | { action: 'merge'; source: string; target: string }
  | { action: 'editEpisode'; seriesId: string; keys: string[]; season: number; episode: number | null }
  | { action: 'remove'; seriesId: string; keys: string[] }
  | { action: 'deleteSeries'; seriesId: string };
export const seriesRecordKey = (record: WatchRecord) =>
  videoIdentity(record).key;
export function episodeNumber(record: WatchRecord): number | null {
  const hint = record.episodeMetadata ?? legacyEpisode(record);
  if (hint) return hint.episode;
  const match =
    record.episode.match(/^P\s*(\d+)$/i) ??
    record.episode.match(/^(?:第\s*)?(\d+)\s*(?:集|话|話|期)?$/) ??
    record.episode.match(/(?:episode|ep\.?|第)\s*(\d+)/i);
  return match && Number(match[1]) > 0 ? Number(match[1]) : null;
}
export function seriesGroups(library: SeriesLibrary, records: WatchRecord[]) {
  const byKey = new Map(records.map((r) => [seriesRecordKey(r), r]));
  return library.series
    .map((series) => {
      const episodes = new Map<
        string,
        {
          part?: string;
          identity: string;
          season: number;
          episode: number | null;
          records: WatchRecord[];
          keys: string[];
        }
      >();
      library.links
        .filter((link) => link.seriesId === series.id)
        .forEach((link) => {
          const record = byKey.get(link.key);
          if (!record) return;
          const id = link.episode == null ? `record:${link.key}` : `${link.season || link.seasonId || 0}:${link.episode}:${link.part || ''}`;
          const item = episodes.get(id) ?? {
            identity: id,
            part: link.part,
            season: link.season,
            episode: link.episode,
            records: [],
            keys: [],
          };
          item.records.push(record);
          item.keys.push(link.key);
          episodes.set(id, item);
        });
      const list = [...episodes.values()].sort(
        (a, b) => a.season - b.season || (a.episode ?? Infinity) - (b.episode ?? Infinity) || '上中下'.indexOf(a.part || '') - '上中下'.indexOf(b.part || ''),
      );
      return {
        ...series,
        episodes: list,
        seasons: [...new Set(list.map((e) => e.season))],
        completed: list.filter((e) => e.records.some(isRecordCompleted)).length,
        lastWatchedAt: Math.max(
          0,
          ...list.flatMap((e) => e.records.map((r) => r.lastWatchedAt)),
        ),
        cover:
          series.poster ||
          list.flatMap((e) => e.records).find((r) => r.thumbnail)?.thumbnail ||
          '',
      };
    })
    .sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
}
export function applySeriesCommand(
  library: SeriesLibrary,
  records: WatchRecord[],
  command: SeriesCommand,
): SeriesLibrary {
  const next: SeriesLibrary = structuredClone(library);
  if (command.action === 'assign') {
    const name = command.name.trim();
    const season = command.season ?? 0;
    if (
      !name ||
      name.length > 120 ||
      !Number.isSafeInteger(season) ||
      season < 0 ||
      !command.entries.length
    )
      throw new Error('Invalid series');
    const entries = command.entries.map((entry) => {
      const record = records.find((r) => r.id === entry.recordId);
      if (!record || (entry.episode != null && (!Number.isSafeInteger(entry.episode) || entry.episode < 1)))
        throw new Error('Invalid episode or missing record');
      return { key: seriesRecordKey(record), episode: entry.episode ?? null };
    });
    let series = next.series.find(
      (s) =>
        s.name.normalize('NFKC').toLowerCase() ===
        name.normalize('NFKC').toLowerCase(),
    );
    if (!series) {
      series = { id: crypto.randomUUID(), name, year: '', poster: '' };
      next.series.push(series);
    }
    const uniqueEntries = new Map(entries.map(e => [e.key, e]));
    next.links = next.links.filter((l) => l.seriesId !== series.id || !uniqueEntries.has(l.key));
    next.links.push(
      ...Array.from(uniqueEntries.values(), (e) => ({
        ...e,
        seriesId: series.id,
        season,
      })),
    );
  } else if (command.action === 'edit') {
    const series = next.series.find((s) => s.id === command.id);
    if (!series || !command.name.trim() || command.name.trim().length > 120)
      throw new Error('Invalid series');
    if (
      command.poster &&
      !/^https?:\/\//i.test(command.poster) &&
      !/^data:image\/(png|jpeg|webp);base64,/i.test(command.poster)
    )
      throw new Error('Invalid poster');
    if (command.poster.length > 3_000_000) throw new Error('Poster too large');
    Object.assign(series, {
      name: command.name.trim(),
      year: command.year.trim(),
      poster: command.poster,
    });
  } else if (command.action === 'merge') {
    if (
      command.source === command.target ||
      !next.series.some((s) => s.id === command.source) ||
      !next.series.some((s) => s.id === command.target)
    )
      throw new Error('Invalid merge');
    const targetKeys = new Set(next.links.filter(l => l.seriesId === command.target).map(l => l.key));
    next.links = next.links.filter(l => l.seriesId !== command.source || !targetKeys.has(l.key));
    next.links.forEach((l) => {
      if (l.seriesId === command.source) l.seriesId = command.target;
    });
    next.series = next.series.filter((s) => s.id !== command.source);
  } else if (command.action === 'editEpisode') {
    const { season, episode } = command;
    const keys = new Set(command.keys);
    const links = next.links.filter(link => link.seriesId === command.seriesId && keys.has(link.key));
    if (!keys.size || new Set(links.map(link => link.key)).size !== keys.size || !Number.isSafeInteger(season) || season < 0 ||
        (episode !== null && (!Number.isSafeInteger(episode) || episode < 1))) throw new Error('Invalid episode update');
    const updated = new Set<string>();
    for (const link of links) {
      if (season !== link.season) delete link.seasonId;
      link.season = season;
      link.episode = episode;
    }
    next.links = next.links.filter(link => {
      if (link.seriesId !== command.seriesId || !keys.has(link.key)) return true;
      if (updated.has(link.key)) return false;
      updated.add(link.key);
      return true;
    });
  } else if (command.action === 'deleteSeries') {
    next.series = next.series.filter(series => series.id !== command.seriesId);
    next.links = next.links.filter(link => link.seriesId !== command.seriesId);
  } else if (command.action === 'remove') {
    next.links = next.links.filter((l) => l.seriesId !== command.seriesId || !command.keys.includes(l.key));
  } else throw new Error('Invalid command');
  return next;
}
export async function getSeriesLibrary(): Promise<SeriesLibrary> {
  return (
    (await chrome.storage.local.get(SERIES_STORAGE_KEY))[
      SERIES_STORAGE_KEY
    ] ?? { series: [], links: [] }
  );
}
