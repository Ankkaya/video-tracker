import type { SiteRule, WatchRecord } from '../../src/shared/types';
import { applySeriesCommand, seriesRecordKey, SERIES_STORAGE_KEY, type SeriesLibrary } from '../../src/shared/seriesLibrary';
import { createSiteIconSamples, showSiteIconPreviewNotice } from './site-icon-samples';
// Isolated screenshot fixture. This file is outside extension entrypoints/public.
const params = new URLSearchParams(location.search);
const requestedLang = params.get('lang') ?? 'zh-CN';
const lang = ['zh-CN', 'zh-TW', 'en-US', 'es', 'de', 'fr'].includes(requestedLang) ? requestedLang : 'zh-CN';
const zh = lang === 'zh-CN';
document.documentElement.lang = lang;
localStorage.setItem('videotracker-language', lang);
const now = Date.now();
const samples = [
  ['bilibili', 'B站', '摄影入门：光线与构图', 'Photography essentials: light and composition', 754, 1680],
  ['youtube', 'YouTube', '周末旅行日志', 'A weekend on the coast', 500, 1200],
  ['vqq', '腾讯视频', '前端开发实战', 'Frontend development workshop', 1510, 2700],
] as const;
let records: WatchRecord[] = samples.map(([platform, platformName, titleZh, titleEn, currentTime, duration], index) => ({
  id: `sample-${index}`, platform, platformName: zh ? platformName : ({ bilibili: 'Bilibili', youtube: 'YouTube', vqq: 'Tencent Video' }[platform]), title: zh ? titleZh : titleEn,
  url: `https://example.com/video/${index}`, episode: zh ? '示例视频' : 'Sample video',
  currentTime, duration, progress: Number(currentTime) / Number(duration),
  lastWatchedAt: now - (index + 1) * 3600000, createdAt: now - 86400000,
}));
const previewState = params.get('state');
if (previewState === 'i18n-demo') {
  const titles: Record<string, [string, string, string, string]> = {
    'zh-CN': ['摄影入门：光线与构图', '海边的周末', '前端开发实战', '夜空观测指南'],
    'zh-TW': ['攝影入門：光線與構圖', '海邊的週末', '前端開發實作', '夜空觀測指南'],
    'en-US': ['Photography: Light and Composition', 'A Weekend on the Coast', 'Web Development Workshop', 'A Guide to the Night Sky'],
    es: ['Fotografía: luz y composición', 'Un fin de semana en la costa', 'Taller de desarrollo web', 'Guía del cielo nocturno'],
    de: ['Fotografie: Licht und Bildaufbau', 'Ein Wochenende an der Küste', 'Workshop zur Webentwicklung', 'Ein Führer durch den Nachthimmel'],
    fr: ['Photographie : lumière et composition', 'Un week-end sur la côte', 'Atelier de développement web', 'Guide du ciel nocturne'],
  };
  records = [...records, {
    ...records[1], id: 'sample-3', url: 'https://example.com/video/3', lastWatchedAt: now - 86400000,
  }].map((record, index) => ({
    ...record,
    title: titles[lang][index],
    episode: '',
    ...(index >= 2 ? { completed: true, completionSource: 'manual', currentTime: record.duration, progress: 1 } : {}),
  }));
}
const siteIconPreview = previewState === 'site-icons';
if (siteIconPreview) records = createSiteIconSamples(now, zh);
const tourPreview = params.get('tour') === '1';
if (previewState === 'empty' || tourPreview) records = [];
const settings = { autoRecord: !tourPreview, autoSync: false, threshold: 30, shortcut: 'Ctrl+Shift+V', siteRules: [{ domain: 'example.com', autoRecord: false, updatedAt: now }] as SiteRule[] };
const storage: Record<string, unknown> = { theme: 'light', video_tracker_settings: settings, video_tracker_records: records };
if (previewState === 'series') {
  const library: SeriesLibrary = { series: [], links: [] };
  records = [];
  for (let i = 0; i < 28; i++) {
    const id = `series-${i}`;
    library.series.push({ id, name: `${zh ? '示例剧集' : 'Sample series'} ${i + 1}`, year: '2026', poster: '' });
    for (let ep = 1; ep <= 2; ep++) {
      const record: WatchRecord = { id: `${id}-${ep}`, title: library.series[i].name, episode: `第 ${ep} 集`, platform: 'youtube', platformName: 'YouTube', url: `https://www.youtube.com/watch?v=${id}-${ep}`, currentTime: ep === 1 ? 100 : 20, duration: 100, progress: ep === 1 ? 1 : .2, completed: ep === 1 || i % 3 === 0, createdAt: now, lastWatchedAt: now - i * 1000 };
      records.push(record); library.links.push({ key: seriesRecordKey(record), seriesId: id, season: 1, episode: ep });
    }
  }
  storage.video_tracker_records = records;
  storage[SERIES_STORAGE_KEY] = library;
}
if (previewState === 'series-showcase') {
  // Public catalogue metadata from TVmaze, without personal viewing history.
  const catalogue = [
    { id: 'stranger-things', zhName: '怪奇物语', enName: 'Stranger Things', year: '2016' },
    { id: 'breaking-bad', zhName: '绝命毒师', enName: 'Breaking Bad', year: '2008' },
    { id: 'game-of-thrones', zhName: '权力的游戏', enName: 'Game of Thrones', year: '2011' },
    { id: 'the-last-of-us', zhName: '最后生还者', enName: 'The Last of Us', year: '2023' },
  ];
  const library: SeriesLibrary = {
    series: catalogue.map(({ id, zhName, enName, year }) => ({
      id,
      name: zh ? zhName : enName,
      year,
      poster: `/scripts/store-preview/posters/${id}.jpg`,
    })),
    links: [],
  };
  storage.video_tracker_records = [];
  storage[SERIES_STORAGE_KEY] = library;
}
// Only the interactive series preview keeps edits. Screenshot fixtures stay reproducible.
const previewDataKeys = ['video_tracker_records', SERIES_STORAGE_KEY] as const;
function previewKey(key: string) { return 'videotracker-preview:series:' + lang + ':' + key; }
if (previewState === 'series') {
  for (const key of previewDataKeys) {
    const saved = localStorage.getItem(previewKey(key));
    if (saved !== null) storage[key] = JSON.parse(saved);
    else localStorage.setItem(previewKey(key), JSON.stringify(storage[key]));
  }
  records = storage.video_tracker_records as WatchRecord[];
}
storage.video_tracker_feature_tour = { step: 0, status: tourPreview ? 'active' : 'skipped' };
const syncState = params.get('sync');
if (syncState === 'success' || syncState === 'error') {
  storage.video_tracker_sync_meta = { state: syncState, lastSyncAt: now, ...(syncState === 'error' ? { lastError: '示例同步失败：网络连接不可用' } : {}) };
}
const listeners = new Set<Function>();
Object.defineProperty(window, 'chrome', { configurable: true, value: {
  storage: {
    local: {
      async get(keys: string | string[]) { return Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map(key => [key, storage[key]])); },
      async set(values: Record<string, unknown>) {
        if (previewState === 'series') {
          for (const key of previewDataKeys) {
            if (key in values) localStorage.setItem(previewKey(key), JSON.stringify(values[key]));
          }
        }
        if (Array.isArray(values.video_tracker_records)) records = values.video_tracker_records as typeof records;
        if (syncState === 'success' || syncState === 'error') {
          if ('video_tracker_auth_meta' in values) {
            values.video_tracker_auth_meta = { isLoggedIn: true, user: { id: 'preview', email: 'preview@example.com' } };
          }
        }
        const changes = Object.fromEntries(Object.entries(values).map(([key, newValue]) => [key, {oldValue: storage[key], newValue}])); Object.assign(storage, values); listeners.forEach(fn => fn(changes, 'local'));
        if ((syncState === 'success' || syncState === 'error') && 'video_tracker_auth_meta' in values) {
          const { useAuth } = await import('../../src/options/composables/useAuth');
          await useAuth().loadAuthMeta();
        }
      },
      async remove(key: string) { delete storage[key]; },
    },
    onChanged: { addListener(fn: Function) { listeners.add(fn); }, removeListener(fn: Function) { listeners.delete(fn); } },
  },
  runtime: {
    getURL(path: string) { return path; },
    async sendMessage({type, data}: any) {
      if (type === 'UPDATE_SERIES_LIBRARY') {
        try {
          const library = applySeriesCommand((storage[SERIES_STORAGE_KEY] as SeriesLibrary) ?? { series: [], links: [] }, records, data);
          await window.chrome.storage.local.set({ [SERIES_STORAGE_KEY]: library });
          return { success: true, library };
        } catch (error) { return { error: String(error) }; }
      }
      if (type === 'GET_RECORDS' || type === 'GET_ALL_RECORDS') return { records: structuredClone(records) };
      if (type === 'GET_SETTINGS') return {settings};
      if (type === 'SET_RECORD_COMPLETED') {
        records = records.map(record => record.id === data.id ? { ...record, completed: data.completed, completionSource: 'manual' } : record);
        await window.chrome.storage.local.set({ video_tracker_records: records });
        return { success: true };
      }
      if (type === 'SET_SITE_RULE') {
        settings.siteRules = [...settings.siteRules.filter(r => r.domain !== data.domain), { ...data, updatedAt: Date.now() }];
        storage.video_tracker_settings = { ...settings };
        listeners.forEach(fn => fn({ video_tracker_settings: { newValue: settings } }, 'local'));
        return { success: true, siteRules: settings.siteRules };
      }
      if (type === 'UPDATE_SETTINGS') {
        Object.assign(settings, data);
        listeners.forEach(fn => fn({ video_tracker_settings: { newValue: { ...settings } } }, 'local'));
        return {success: true};
      }
      if (type === 'DELETE_RECORD' || type === 'DELETE_RECORDS') {
        const ids = new Set(type === 'DELETE_RECORD' ? [data.id] : data.ids);
        await window.chrome.storage.local.set({ video_tracker_records: records.filter(record => !ids.has(record.id)) });
        return { success: true };
      }
      return {success: true};
    },
  },
  commands: { async getAll() { return [{ name: 'manual-save', shortcut: settings.shortcut }]; } },
  tabs: {
    async create() { return { id: 2 }; },
    async query() { return []; },
  },
} });
const { createApp } = await import('vue');
const {default: i18n} = await import('../../src/locales');
if (params.get('view') === 'popup') {
  document.body.innerHTML = `<main class="showcase"><section class="showcase-copy"><div class="eyebrow">VideoTracker</div><h1>${zh ? '打开记录，<br>接着上次看。' : 'Your next play.<br>Right where you left off.'}</h1><p>${zh ? '最近观看一目了然。<br>点击视频记录，回到上次进度。' : 'Your recent videos, at a glance.<br>Open a record to resume watching.'}</p><small>${zh ? '真实界面 · 示例记录' : 'Actual interface · Sample records'}</small></section><section class="popup-frame"><div id="app"></div></section></main>`;
  const {default: App} = await import('../../src/popup/App.vue');
  createApp(App).use(i18n).mount('#app');
} else {
  const {default: App} = await import('../../src/options/App.vue');
  createApp(App).use(i18n).mount('#app');
}
if (siteIconPreview && params.get('view') !== 'popup') {
  await import('./site-icons-preview.css');
  showSiteIconPreviewNotice(zh);
}
// Optional UI-only sync states; never connect this fixture to a real account.
const syncPreview = params.get('sync');
if (syncPreview === 'success' || syncPreview === 'error') {
  storage.video_tracker_auth_meta = { isLoggedIn: true, user: { id: 'preview', email: 'preview@example.com' } };
  storage.video_tracker_sync_meta = {
    state: syncPreview,
    lastSyncAt: now,
    ...(syncPreview === 'error' ? { lastError: '示例同步失败：网络连接不可用' } : {}),
  };
  const { useAuth } = await import('../../src/options/composables/useAuth');
  const { useSync } = await import('../../src/options/composables/useSync');
  await useAuth().loadAuthMeta();
  await useSync().loadSyncMeta();
  // Restore the synthetic identity after mounted session checks finish.
  setTimeout(() => { void useAuth().loadAuthMeta(); void useSync().loadSyncMeta(); }, 1000);
}
export {};
