import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { createI18n } from 'vue-i18n';
import { readFileSync } from 'node:fs';
import i18n, { getDefaultLanguage, resolveLanguage, setLanguage, STORAGE_KEY_LANGUAGE, SUPPORTED_LANGUAGES } from '../src/locales';
import en from '../src/locales/en-US';
import zh from '../src/locales/zh-CN';
import tw from '../src/locales/zh-TW';
import es from '../src/locales/es';
import de from '../src/locales/de';
import fr from '../src/locales/fr';
import { formatDate } from '../src/options/utils/format';

function flatten(messages: Record<string, unknown>, prefix = ''): Record<string, string> {
  return Object.fromEntries(Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? prefix + '.' + key : key;
    return typeof value === 'string' ? [[path, value]] : Object.entries(flatten(value as Record<string, unknown>, path));
  }));
}
const locales = { 'zh-CN': zh, 'en-US': en, 'zh-TW': tw, es, de, fr };
const placeholders = (message: string) => [...message.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();

beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });

describe('complete translations', () => {
  for (const [locale, messages] of Object.entries(locales)) {
    it(locale + ' has all keys, valid messages and the same interpolation parameters', () => {
      const actual = flatten(messages);
      const reference = flatten(en);
      expect(Object.keys(actual).sort()).toEqual(Object.keys(reference).sort());
      const errors: unknown[] = [];
      const translator = createI18n({
        legacy: false, locale, fallbackLocale: false, messages: { [locale]: messages },
        onError: (error: unknown) => errors.push(error),
      }).global;
      for (const [key, value] of Object.entries(actual)) {
        expect(value.trim(), key).not.toBe('');
        expect(placeholders(value), key).toEqual(placeholders(reference[key]));
        const params = Object.fromEntries(placeholders(value).map(name => [name, '3']));
        expect(translator.t(key, params), key).not.toBe(key);
      }
      expect(errors).toEqual([]);
    });
  }

  it('ships localized extension metadata for every interface language', () => {
    for (const locale of Object.keys(SUPPORTED_LANGUAGES)) {
      const folder = locale.replace('-', '_');
      const metadata = JSON.parse(readFileSync(new URL('../public/_locales/' + folder + '/messages.json', import.meta.url), 'utf8'));
      expect(Object.keys(metadata).sort()).toEqual(['extensionDescription', 'extensionName', 'manualSaveDescription']);
      expect(metadata.extensionDescription.message.length).toBeLessThanOrEqual(132);
      expect(metadata.manualSaveDescription.message).not.toBe('');
    }
  });
});

describe('browser language selection', () => {
  it.each([
    ['zh-TW', 'zh-TW'], ['zh-HK', 'zh-TW'], ['zh-MO', 'zh-TW'], ['zh-Hant', 'zh-TW'],
    ['zh-Hant-CN', 'zh-TW'], ['zh-Hans-HK', 'zh-CN'], ['zh-CN', 'zh-CN'], ['zh-SG', 'zh-CN'],
    ['zh', 'zh-CN'], ['ES_mx', 'es'], ['es-ES', 'es'], ['de-AT', 'de'], ['de-CH', 'de'],
    ['fr-CA', 'fr'], ['fr-FR', 'fr'], ['en-GB', 'en-US'], ['ja-JP', undefined],
  ])('resolves %s to %s', (browser, expected) => {
    expect(resolveLanguage(browser)).toBe(expected);
  });

  it('uses the first supported browser language and falls back to English', () => {
    vi.stubGlobal('navigator', { language: 'ja-JP', languages: ['ja-JP', 'fr-CA', 'de'] });
    expect(getDefaultLanguage()).toBe('fr');
    vi.stubGlobal('navigator', { language: 'ja-JP', languages: ['ja-JP'] });
    expect(getDefaultLanguage()).toBe('en-US');
  });

  it.each(Object.keys(SUPPORTED_LANGUAGES))('retains the saved choice %s', locale => {
    vi.stubGlobal('navigator', { language: 'en-US', languages: ['en-US'] });
    localStorage.setItem(STORAGE_KEY_LANGUAGE, locale);
    expect(getDefaultLanguage()).toBe(locale);
  });

  it('ignores invalid saved values', () => {
    localStorage.setItem(STORAGE_KEY_LANGUAGE, 'toString');
    vi.stubGlobal('navigator', { language: 'de-DE', languages: ['de-DE'] });
    expect(getDefaultLanguage()).toBe('de');
  });

  it('still detects browser language if local storage cannot be read', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('unavailable'); } });
    vi.stubGlobal('navigator', { language: 'zh-HK', languages: ['zh-HK'] });
    expect(getDefaultLanguage()).toBe('zh-TW');
  });

  it('updates the active language and document language when switched, even if saving fails', async () => {
    setLanguage('es');
    await nextTick();
    expect(localStorage.getItem(STORAGE_KEY_LANGUAGE)).toBe('es');
    expect(i18n.global.locale.value).toBe('es');
    expect(document.documentElement.lang).toBe('es');
    vi.stubGlobal('localStorage', { setItem() { throw new Error('unavailable'); } });
    expect(() => setLanguage('de')).not.toThrow();
    await nextTick();
    expect(i18n.global.locale.value).toBe('de');
    expect(document.documentElement.lang).toBe('de');
  });

  it('applies language changes from another open extension page', async () => {
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY_LANGUAGE, newValue: 'fr' }));
    await nextTick();
    expect(i18n.global.locale.value).toBe('fr');
    expect(document.documentElement.lang).toBe('fr');
  });
});

describe('localized watch dates', () => {
  const now = Date.UTC(2026, 10, 21, 12);
  it.each([
    ['es', 'hace 3 minutos'], ['de', 'vor 3 Minuten'], ['fr', 'il y a 3 minutes'], ['zh-TW', '3 分鐘前'],
  ])('formats elapsed time in %s', (locale, expected) => {
    expect(formatDate(now - 180000, locale, now)).toBe(expected);
  });

  it.each(Object.keys(SUPPORTED_LANGUAGES))('formats recent and older dates in %s', locale => {
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    expect(formatDate(now, locale, now)).toBe(relative.format(0, 'second'));
    expect(formatDate(now - 2 * 3600000, locale, now)).toBe(relative.format(-2, 'hour'));
    expect(formatDate(now - 2 * 86400000, locale, now)).toBe(relative.format(-2, 'day'));
    const older = now - 10 * 86400000;
    expect(formatDate(older, locale, now)).toBe(new Date(older).toLocaleDateString(locale));
  });
});
