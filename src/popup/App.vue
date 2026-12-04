<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { WatchRecord } from '../shared/types';
import { MSG, STORAGE_KEYS } from '../shared/constants';
import { logger } from '../shared/logger';
import SearchBar from './components/SearchBar.vue';
import RecordList from './components/RecordList.vue';
import EmptyState from './components/EmptyState.vue';
import SyncModal from './components/SyncModal.vue';
import { useAuth } from '../options/composables/useAuth';
import { useTheme } from '../shared/composables/useTheme';
import { useSync } from '../options/composables/useSync';
import { buildRecordResumeUrl } from '../shared/resume';
import BrandIcon from '../shared/components/BrandIcon.vue';
import { isRecordCompleted } from '../shared/watchStatus';
import { storeReviewUrl } from '../shared/storeReview';

const { t, locale } = useI18n();
const { isLoggedIn, loadAuthMeta, checkSession } = useAuth();
const { theme, toggleTheme } = useTheme();
const { isSyncing, syncMeta, loadSyncMeta } = useSync();

const query = ref('');
const records = ref<WatchRecord[]>([]);
const recordsLoaded = ref(false);
const recordsError = ref(false);
const manualSaveStatus = ref<'idle' | 'saving' | 'success' | 'error'>('idle');
const showSyncModal = ref(false);
const reviewUrl = storeReviewUrl();
const reviewStage = ref<'first' | 'reminder'>();
const reviewSnoozing = ref(false);

async function loadReviewInvitation() {
  if (!reviewUrl || !recordsLoaded.value) return;
  try {
    const response = await chrome.runtime.sendMessage({ type: MSG.CLAIM_STORE_REVIEW });
    if (response?.stage === 'first' || response?.stage === 'reminder') {
      reviewStage.value = response.stage;
    }
  } catch (error) {
    logger.warn('Unable to load review invitation:', error);
  }
}

async function postponeReview() {
  if (reviewStage.value !== 'first' || reviewSnoozing.value) return;
  reviewSnoozing.value = true;
  try {
    const response = await chrome.runtime.sendMessage({ type: MSG.SNOOZE_STORE_REVIEW });
    if (!response?.success) throw new Error(response?.error || 'Unable to postpone review');
    reviewStage.value = undefined;
  } catch (error) {
    logger.warn('Unable to postpone review invitation:', error);
  } finally {
    reviewSnoozing.value = false;
  }
}

async function loadRecords() {
  recordsError.value = false;
  try {
    const response = await chrome.runtime.sendMessage({ type: MSG.GET_RECORDS });
    if (response?.records && !response.error) {
      records.value = response.records
        .sort((a: WatchRecord, b: WatchRecord) => b.lastWatchedAt - a.lastWatchedAt);
      recordsLoaded.value = true;
    } else {
      throw new Error('Records unavailable');
    }
  } catch (err) {
    logger.error('获取记录失败:', err);
    recordsError.value = true;
  }
}

function onStorageChanged(changes: Record<string, chrome.storage.StorageChange>, areaName: string) {
  if (areaName === 'local' && changes[STORAGE_KEYS.RECORDS]) {
    void loadRecords();
  }
  if (areaName === 'local' && changes[STORAGE_KEYS.SYNC_META]) {
    void loadSyncMeta();
  }
  if (areaName === 'local' && changes[STORAGE_KEYS.AUTH_META]) {
    void loadAuthMeta();
    void loadSyncMeta();
  }
}

onMounted(async () => {
  chrome.storage.onChanged.addListener(onStorageChanged);
  await loadRecords();
  void loadReviewInvitation();
  await checkSession();
  await loadSyncMeta();
});

onUnmounted(() => {
  chrome.storage.onChanged.removeListener(onStorageChanged);
});

const continuingRecords = computed(() => records.value.filter(record => !isRecordCompleted(record)));
const recentRecords = computed(() => continuingRecords.value.filter(record =>
  `${record.title} ${record.episode}`.toLowerCase().includes(query.value.trim().toLowerCase())
).slice(0, 3));

async function deleteRecord(id: string) {
  try {
    await chrome.runtime.sendMessage({ type: MSG.DELETE_RECORD, data: { id } });
    records.value = records.value.filter((r) => r.id !== id);
  } catch (err) {
    logger.error('删除记录失败:', err);
  }
}

async function openRecord(record: WatchRecord) {
  try {
    await chrome.tabs.create({ url: buildRecordResumeUrl(record) });
  } catch (err) {
    logger.error('打开记录失败:', err);
  }
}

function openSettings() {
  chrome.tabs.create({ url: chrome.runtime.getURL('/options.html?tab=settings') });
}

function openAllRecords() {
  chrome.tabs.create({ url: chrome.runtime.getURL('/options.html') });
}

function openFeedback() {
  chrome.tabs.create({ url: chrome.runtime.getURL('/options.html?tab=feedback') });
}

/** 手动记录当前标签页（仅 URL + 标题） */
async function manualAddCurrentPage() {
  manualSaveStatus.value = 'saving';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
      manualSaveStatus.value = 'error';
      setTimeout(() => { manualSaveStatus.value = 'idle'; }, 2000);
      return;
    }

    const response = await chrome.runtime.sendMessage({
      type: MSG.MANUAL_ADD_RECORD,
      data: { url: tab.url, title: tab.title || t('popup.emptyTitle') },
    });

    if (response?.success) {
      manualSaveStatus.value = 'success';
      await loadRecords();
    } else {
      manualSaveStatus.value = 'error';
    }
  } catch (err) {
    logger.error('手动添加失败:', err);
    manualSaveStatus.value = 'error';
  }
  setTimeout(() => { manualSaveStatus.value = 'idle'; }, 2000);
}

/** 启动 DOM 选择器模式：让用户在页面上选择时间元素 */
async function startPickerMode() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    // 向 content script 发送启动选择器的消息
    await chrome.tabs.sendMessage(tab.id, { type: MSG.START_PICKER });

    // 关闭 popup，让用户在页面上操作
    window.close();
  } catch (err) {
    logger.error('启动选择器失败:', err);
  }
}

const syncButtonState = computed(() => {
  if (!isLoggedIn.value) return 'offline';
  if (isSyncing.value || syncMeta.value.state === 'syncing') return 'syncing';
  if (syncMeta.value.state === 'error') return 'error';
  if (syncMeta.value.lastSyncAt) return 'synced';
  return 'idle';
});

function getSyncStatusText() {
  switch (syncButtonState.value) {
    case 'offline':
      return t('popup.sync.notLoggedIn');
    case 'syncing':
      return t('popup.sync.syncing');
    case 'error':
      return t('popup.sync.syncFailed');
    case 'synced':
      return t('popup.sync.synced');
    default:
      return t('popup.sync.notSynced');
  }
}

function getCloudIcon() {
  switch (syncButtonState.value) {
    case 'syncing':
      return '↻';
    case 'error':
      return '!';
    case 'synced':
      return '✓';
    default:
      return '☁';
  }
}

function getCloudIconColor() {
  switch (syncButtonState.value) {
    case 'synced':
      return '#2f9e44';
    case 'syncing':
      return '#4361ee';
    case 'error':
      return '#d9480f';
    default:
      return '#8c8c99';
  }
}

function getSyncButtonTitle() {
  if (syncMeta.value.lastError) {
    return syncMeta.value.lastError;
  }

  if (syncMeta.value.lastSyncAt) {
    return `${t('popup.sync.lastSync')}: ${new Date(syncMeta.value.lastSyncAt).toLocaleString(locale.value)}`;
  }

  return getSyncStatusText();
}

function getSyncStatusClass() {
  return `sync-${syncButtonState.value}`;
}

function getThemeIcon() {
  switch (theme.value) {
    case 'light': return '☀️';
    case 'dark': return '🌙';
    default: return '🌓';
  }
}

function handleSyncMessage(text: string, type: 'success' | 'error' | 'info') {
  logger.log(`[${type}] ${text}`);
  void loadSyncMeta();
}

function handleSyncClick() {
  if (!isLoggedIn.value) {
    chrome.tabs.create({ url: chrome.runtime.getURL('/options.html?login=true') });
  } else {
    showSyncModal.value = true;
  }
}
</script>

<template>
  <div class="popup-container">
    <header class="header">
      <h1 class="title"><BrandIcon /> {{ t('popup.title') }}</h1>
      <div class="header-actions">
        <button
          class="sync-btn"
          :class="getSyncStatusClass()"
          @click="handleSyncClick"
          :title="getSyncButtonTitle()"
        >
          <span class="cloud-icon" :style="{ color: getCloudIconColor() }">{{ getCloudIcon() }}</span>
          <span class="sync-text">{{ getSyncStatusText() }}</span>
        </button>
        <button class="theme-btn" @click="toggleTheme" :title="t('common.theme')">
          {{ getThemeIcon() }}
        </button>
        <button class="settings-btn" @click="openFeedback" :title="t('options.tabs.feedback')" :aria-label="t('options.tabs.feedback')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path d="m2 7 8.9 6a2 2 0 0 0 2.2 0L22 7" />
          </svg>
        </button>
        <button class="settings-btn" @click="openSettings" :title="t('common.settings')" :aria-label="t('common.settings')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 3h4l.6 2.5 1.8 1 2.5-.7 2 3.4-1.9 1.8v2l1.9 1.8-2 3.4-2.5-.7-1.8 1L14 21h-4l-.6-2.5-1.8-1-2.5.7-2-3.4L5 13v-2L3.1 9.2l2-3.4 2.5.7 1.8-1L10 3Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      </div>
    </header>

    <main class="popup-content" :class="{ 'is-empty': !continuingRecords.length }">
      <template v-if="continuingRecords.length">
        <SearchBar v-model:query="query" />
        <div class="records-content">
          <div v-if="recordsError" class="no-results" role="alert">
            {{ t('options.records.loadFailed') }} <button @click="loadRecords">{{ t('common.retry') }}</button>
          </div>
          <RecordList
            v-if="recentRecords.length > 0"
            :records="recentRecords"
            @delete="deleteRecord"
            @open="openRecord"
          />
          <div v-else class="no-results">
            <p>{{ t('options.records.noMatches') }}</p>
            <button @click="query = ''">{{ t('popup.clearSearch') }}</button>
          </div>
        </div>
      </template>

      <section v-if="reviewStage && reviewUrl" class="review-invite" aria-labelledby="review-invite-title">
        <button class="review-close" type="button" :aria-label="t('storeReview.dismiss')"
          :title="t('storeReview.dismiss')" :disabled="reviewSnoozing" @click="reviewStage = undefined">×</button>
        <h2 id="review-invite-title">{{ t('storeReview.title') }}</h2>
        <p>{{ t('storeReview.description') }}</p>
        <div class="review-actions">
          <a :href="reviewUrl" target="_blank" rel="noopener noreferrer" @click="reviewStage = undefined">
            {{ t('storeReview.action') }}
          </a>
          <button v-if="reviewStage === 'first'" type="button" :disabled="reviewSnoozing" @click="postponeReview">
            {{ t('storeReview.later') }}
          </button>
        </div>
      </section>

      <div class="more-action">
        <div v-if="!continuingRecords.length" class="empty-message">
          <div v-if="recordsError" class="no-results" role="alert">
            {{ t('options.records.loadFailed') }} <button @click="loadRecords">{{ t('common.retry') }}</button>
          </div>
          <EmptyState v-else-if="recordsLoaded" />
        </div>
        <button class="view-all-btn" @click="openAllRecords">
          {{ t('popup.viewAllRecords') }}
        </button>
      </div>
    </main>

    <div class="fallback-actions">
      <span class="fallback-label">{{ t('popup.fallbackLabel') }}</span>
      <button
        class="fallback-btn"
        :class="{ success: manualSaveStatus === 'success', error: manualSaveStatus === 'error' }"
        :disabled="manualSaveStatus === 'saving'"
        @click="manualAddCurrentPage"
        :title="t('popup.manualRecord')"
      >
        <span v-if="manualSaveStatus === 'idle'">{{ t('popup.manualRecord') }}</span>
        <span v-else-if="manualSaveStatus === 'saving'">{{ t('popup.recording') }}</span>
        <span v-else-if="manualSaveStatus === 'success'">{{ t('popup.recorded') }}</span>
        <span v-else>{{ t('popup.failed') }}</span>
      </button>
      <button
        class="fallback-btn"
        @click="startPickerMode"
        :title="t('popup.selectTime')"
      >
        {{ t('popup.selectTime') }}
      </button>
    </div>

    <SyncModal v-model:show="showSyncModal" @message="handleSyncMessage" />
  </div>
</template>

<style scoped>
.review-invite {
  position: relative;
  flex-shrink: 0;
  margin-top: 8px;
  padding: 12px;
  border: 1px solid rgba(67, 97, 238, 0.25);
  border-radius: 8px;
  background: rgba(67, 97, 238, 0.1);
}
.review-invite h2 { margin: 0 25px 4px 0; font-size: 14px; }
.review-invite p { margin: 0 0 8px; font-size: 12px; }
.review-actions { display: flex; gap: 8px; align-items: center; }
.review-actions a {
  padding: 5px 10px;
  border-radius: 6px;
  background: #4361ee;
  color: #fff;
  text-decoration: none;
}
.review-actions a:hover { background: #3451de; }
.review-invite button {
  border: 0;
  border-radius: 6px;
  padding: 4px 8px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.review-invite button:hover { background: rgba(67, 97, 238, 0.14); }
.review-close { position: absolute; top: 5px; right: 5px; font-size: 18px; line-height: 1; }

.popup-container {
  padding: 12px;
  min-width: 360px;
  min-height: 420px;
  max-height: 600px;
  display: flex;
  flex-direction: column;
}

.popup-content { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.popup-content > :deep(.search-bar) { flex-shrink: 0; }
.records-content { flex: 1; min-height: 0; overflow-y: auto; }
.more-action { position: relative; flex-shrink: 0; margin-top: 12px; }
.is-empty { justify-content: center; }
.is-empty .more-action { width: 230px; max-width: 100%; align-self: center; margin-top: 0; }
.empty-message { position: absolute; bottom: calc(100% + 18px); width: 100%; text-align: center; color: #8c8c99; }
.no-results { padding: 16px; font-size: 12px; text-align: center; }
.no-results p { margin: 6px 0; font-size: 12px; line-height: 1.6; }
.no-results button { margin-top: 8px; border: none; background: transparent; color: #4361ee; cursor: pointer; }

.header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.header-actions > :not(.sync-btn),
.cloud-icon,
.title > :first-child {
  flex-shrink: 0;
}

.sync-btn {
  background: #f6f7fb;
  border: 1px solid #e3e6ef;
  color: #4a4f61;
  cursor: pointer;
  font-size: 12px;
  padding: 4px 9px;
  border-radius: 6px;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 132px;
  min-width: 0;
  min-height: 28px;
}

.sync-btn:hover {
  background: #eef2ff;
  border-color: rgba(67, 97, 238, 0.35);
}

.cloud-icon {
  font-size: 16px;
  line-height: 1;
  width: 16px;
  text-align: center;
}

.sync-syncing .cloud-icon {
  animation: sync-spin 1s linear infinite;
}

.sync-text {
  font-size: 12px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sync-synced {
  background: #edf9f0;
  border-color: #b7e4c7;
  color: #2f9e44;
}

.sync-syncing {
  background: #edf2ff;
  border-color: #bac8ff;
  color: #364fc7;
}

.sync-error {
  background: #fff4e6;
  border-color: #ffc078;
  color: #d9480f;
}

@keyframes sync-spin {
  to {
    transform: rotate(360deg);
  }
}

.title {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 700;
  color: #1a1a2e;
}

.theme-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  padding: 4px;
  border-radius: 6px;
  transition: background 0.2s;
}

.theme-btn:hover {
  background: rgba(67, 97, 238, 0.1);
}

.settings-btn {
  display: grid;
  place-items: center;
  background: none;
  border: none;
  color: inherit;
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: background 0.2s;
}

.settings-btn:hover {
  background: rgba(67, 97, 238, 0.1);
}

.view-all-btn {
  width: 100%;
  padding: 10px 16px;
  background: #f5f6fe;
  border: 1px solid #dde1f4;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #4361ee;
  cursor: pointer;
  transition: all 0.2s;
}

.view-all-btn:focus-visible { outline: 2px solid #4361ee; outline-offset: 2px; }

.view-all-btn:hover {
  background: #4361ee;
  color: white;
  border-color: #4361ee;
}

.fallback-actions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #eeeeee;
}

.fallback-label {
  flex: 0 0 100%;
  text-align: right;
  font-size: 12px;
  color: #888;
}

.fallback-btn {
  border: 1px solid #e0e0e0;
  background: #ffffff;
  color: #555;
  border-radius: 6px;
  padding: 6px 8px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.fallback-btn:hover {
  border-color: #4361ee;
  color: #4361ee;
  background: rgba(67, 97, 238, 0.06);
}

.fallback-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.fallback-btn.success {
  border-color: #2ecc71;
  color: #27ae60;
  background: rgba(46, 204, 113, 0.1);
}

.fallback-btn.error {
  border-color: #e74c3c;
  color: #c0392b;
  background: rgba(231, 76, 60, 0.1);
}

</style>

<style>
/* Dark mode styles (unscoped so html.dark ancestor selector works) */
html.dark .popup-container {
  background: #1a1a2e;
  color: #e0e0e0;
}

html.dark .title {
  color: #fff;
}

html.dark .sync-text {
  color: inherit;
}

html.dark .header {
  border-bottom: 1px solid #2d2d44;
}

html.dark .sync-btn:hover {
  background: rgba(67, 97, 238, 0.2);
}

html.dark .sync-btn {
  background: #222238;
  border-color: #383852;
  color: #b9bdd0;
}

html.dark .sync-synced {
  background: rgba(47, 158, 68, 0.16);
  border-color: rgba(47, 158, 68, 0.42);
  color: #69db7c;
}

html.dark .sync-syncing {
  background: rgba(67, 97, 238, 0.2);
  border-color: rgba(116, 143, 252, 0.45);
  color: #91a7ff;
}

html.dark .sync-error {
  background: rgba(217, 72, 15, 0.16);
  border-color: rgba(255, 146, 43, 0.45);
  color: #ffa94d;
}

html.dark .settings-btn {
  color: #aaa;
}

html.dark .settings-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

html.dark .theme-btn {
  color: #aaa;
}

html.dark .theme-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

html.dark .view-all-btn {
  background: rgba(67, 97, 238, 0.2);
  color: #4361ee;
  border-color: #4361ee;
}

html.dark .view-all-btn:hover {
  background: rgba(67, 97, 238, 0.3);
}

html.dark .fallback-actions {
  border-top: 1px solid #2d2d44;
}

html.dark .fallback-label {
  color: #888;
}

html.dark .fallback-btn {
  border-color: #3d3d5c;
  background: #1a1a2e;
  color: #aaa;
}

html.dark .fallback-btn:hover {
  border-color: #4361ee;
  color: #4361ee;
  background: rgba(67, 97, 238, 0.1);
}
</style>
