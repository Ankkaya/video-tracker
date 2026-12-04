export interface EpisodeMetadata {
  seriesTitle: string;
  seriesId?: string;
  season: number;
  episode: number;
  part?: string;
  poster?: string;
  episodeId?: string;
  seasonId?: string;
}

const numbered = /(?:第\s*(\d+)\s*[集话話期]|\b(?:episode|ep)\.?\s*(\d+)\b|\bS\d+E(\d+)\b)\s*[（(]?([上中下])?/i;
export function seasonNumber(title: string) {
  const match = title.match(/第\s*([一二三四五六七八九十零百\d]+)\s*季|\bS(\d+)E\d+/i);
  const value = match?.[1] || match?.[2];
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const digits = '零一二三四五六七八九';
  const parts = value.split('十');
  if (parts.length === 2) return (parts[0] ? digits.indexOf(parts[0]) : 1) * 10 + digits.indexOf(parts[1] || '零');
  return Math.max(0, digits.indexOf(value));
}
export function episodeHint(title: string, episode: string) {
  if (/预告|花絮|番外|trailer|behind the scenes/i.test(title + ' ' + episode)) return;
  const match = numbered.exec(title);
  const label = numbered.exec(episode) ?? match;
  const number = Number(label?.[1] ?? label?.[2] ?? label?.[3] ?? (/^(?:P\s*)?\d+$/i.test(episode) ? episode.replace(/^P/i, '') : ''));
  const season = seasonNumber(title);
  if (!Number.isSafeInteger(number) || number < 1) return;
  const seriesTitle = (match ? (title.slice(0, match.index).trim() || title.slice(match.index + match[0].length)) : title).replace(/第\s*[一二三四五六七八九十零\d]+\s*季\s*$/, '').replace(/^[\s·:：_|-]+|[\s·:：_|-]+$/g, '').trim();
  return { seriesTitle, season, episode: number, part: label?.[4] };
}

export function legacyEpisode(record: { platform: string; url: string; title: string; episode: string }): EpisodeMetadata | undefined {
  const hint = episodeHint(record.title, record.episode);
  if (!hint?.seriesTitle) return;
  const cover = record.platform === 'vqq' && record.url.match(/^https?:\/\/v\.qq\.com\/x\/cover\/([\w]+)\/[\w]+\.html(?:[?#]|$)/);
  return { ...hint, seriesId: cover ? cover[1] : undefined };
}
