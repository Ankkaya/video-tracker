import { watch } from 'vue';
import { createI18n } from 'vue-i18n';
import zhCN from './zh-CN';
import enUS from './en-US';
import zhTW from './zh-TW';
import es from './es';
import de from './de';
import fr from './fr';

export const STORAGE_KEY_LANGUAGE = 'videotracker-language';
export const SUPPORTED_LANGUAGES = {
  'zh-CN': '简体中文', 'zh-TW': '繁體中文', 'en-US': 'English',
  es: 'Español', de: 'Deutsch', fr: 'Français',
} as const;
export type Language = keyof typeof SUPPORTED_LANGUAGES;

export function isLanguage(value: string): value is Language {
  return Object.prototype.hasOwnProperty.call(SUPPORTED_LANGUAGES, value);
}

export function resolveLanguage(tag: string): Language | undefined {
  const [language, ...subtags] = tag.toLowerCase().replaceAll('_', '-').split('-');
  if (language === 'zh') {
    if (subtags.includes('hant')) return 'zh-TW';
    if (subtags.includes('hans')) return 'zh-CN';
    return subtags.some(part => ['tw', 'hk', 'mo'].includes(part)) ? 'zh-TW' : 'zh-CN';
  }
  if (language === 'en') return 'en-US';
  if (language === 'es' || language === 'de' || language === 'fr') return language;
  return undefined;
}

export function getDefaultLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_LANGUAGE);
    if (saved && isLanguage(saved)) return saved;
  } catch {
    // Use browser preferences when storage is blocked.
  }
  for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const language = resolveLanguage(tag);
    if (language) return language;
  }
  return 'en-US';
}

const i18n = createI18n({
  legacy: false,
  locale: getDefaultLanguage(),
  fallbackLocale: 'en-US',
  messages: { 'zh-CN': zhCN, 'en-US': enUS, 'zh-TW': zhTW, es, de, fr },
});

export function setLanguage(lang: Language) {
  i18n.global.locale.value = lang;
  try {
    localStorage.setItem(STORAGE_KEY_LANGUAGE, lang);
  } catch {
    // Apply the choice even if persistence is unavailable.
  }
}

watch(i18n.global.locale, language => {
  document.documentElement.lang = language;
}, { immediate: true });

window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY_LANGUAGE) {
    i18n.global.locale.value = event.newValue && isLanguage(event.newValue)
      ? event.newValue : getDefaultLanguage();
  }
});

export default i18n;
