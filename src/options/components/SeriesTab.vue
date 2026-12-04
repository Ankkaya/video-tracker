<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  NCard,
  NButton,
  NTooltip,
  NInput,
  NPagination,
  NEmpty,
  NText,
  NSpace,
  NRadioGroup,
  NSpin,
  NRadioButton,
  NModal,
  NAutoComplete,
  NAlert,
  NTag,
  NProgress,
  NCollapse,
  NCollapseItem,
  useDialog,
  useMessage,
} from 'naive-ui';
import type { WatchRecord } from '../../shared/types';
import {
  getSeriesLibrary,
  seriesGroups,
  SERIES_STORAGE_KEY,
  type SeriesLibrary,
  type SeriesCommand,
} from '../../shared/seriesLibrary';
import { STORAGE_KEYS } from '../../shared/constants';
import { isRecordCompleted } from '../../shared/watchStatus';
import { buildRecordResumeUrl } from '../../shared/resume';
import { api } from '../composables/useApi';
import { useSeriesText } from '../composables/useSeriesText';
import { useDebouncedQuery } from '../composables/useDebouncedQuery';
import { formatTime } from '../utils/format';
const { t } = useI18n();
const { st, seasonLabel } = useSeriesText();
const message = useMessage();
const dialog = useDialog();
const records = ref<WatchRecord[]>([]),
  library = ref<SeriesLibrary>({ series: [], links: [] });
const loaded = ref(false),
  loadError = ref(false),
  busy = ref(false),
  query = ref(''),
  status = ref('all'),
  page = ref(1),
  pageSize = ref(10),
  active = ref<string | null>(null),
  season = ref(0);
const groups = computed(() => seriesGroups(library.value, records.value));
const { applied, querying, refresh } = useDebouncedQuery(() => ({ query: query.value, status: status.value }));
const filtered = computed(() =>
  groups.value.filter(
    (s) =>
      s.name.toLocaleLowerCase().includes(applied.value.query.toLocaleLowerCase()) &&
      (applied.value.status === 'all' ||
        (applied.value.status === 'completed'
          ? s.episodes.length > 0 && s.completed === s.episodes.length
          : s.completed < s.episodes.length)),
  ),
);
const paged = computed(() =>
  filtered.value.slice(
    (page.value - 1) * pageSize.value,
    page.value * pageSize.value,
  ),
);
const current = computed(() => groups.value.find((s) => s.id === active.value));
const episodes = computed(
  () => current.value?.episodes.filter((e) => e.season === season.value) ?? [],
);
const failedImages = ref(new Set<string>());
const showEdit = ref(false),
  editName = ref(''),
  editYear = ref(''),
  editPoster = ref(''),
  editError = ref('');
const upload = ref<HTMLInputElement | null>(null);
watch([query, status, pageSize], () => (page.value = 1));
watch(
  () => filtered.value.length,
  () =>
    (page.value = Math.min(
      page.value,
      Math.max(1, Math.ceil(filtered.value.length / pageSize.value)),
    )),
);
watch(current, (value) => {
  if (value && !value.seasons.includes(season.value))
    season.value = value.seasons[0] ?? 0;
});
let generation = 0;
async function load() {
  const run = ++generation;
  try {
    const [r, l] = await Promise.all([api.getRecords(), getSeriesLibrary()]);
    if (run !== generation) return;
    records.value = r;
    library.value = l;
    loaded.value = true;
    loadError.value = false;
  } catch {
    if (run === generation) loadError.value = true;
  }
}
function changed(
  changes: Record<string, chrome.storage.StorageChange>,
  area: string,
) {
  if (
    area === 'local' &&
    (changes[STORAGE_KEYS.RECORDS] || changes[SERIES_STORAGE_KEY])
  )
    void load();
}
onMounted(() => {
  void load();
  chrome.storage.onChanged.addListener(changed);
});
onUnmounted(() => {
  generation++;
  chrome.storage.onChanged.removeListener(changed);
});
async function mutate(command: SeriesCommand) {
  if (busy.value) return false;
  busy.value = true;
  try {
    library.value = await api.updateSeries(command);
    message.success(st('saved'));
    return true;
  } catch {
    message.error(st('failed'));
    return false;
  } finally {
    busy.value = false;
  }
}
function open(id: string, stn?: number) {
  active.value = id;
  season.value = stn ?? groups.value.find((s) => s.id === id)?.seasons[0] ?? 0;
}
function edit() {
  if (!current.value) return;
  editName.value = current.value.name;
  editYear.value = current.value.year;
  editPoster.value = current.value.poster;
  editError.value = '';
  showEdit.value = true;
}
async function saveEdit() {
  if (!editName.value.trim()) {
    editError.value = st('invalid');
    return;
  }
  if (
    await mutate({
      action: 'edit',
      id: active.value!,
      name: editName.value,
      year: editYear.value,
      poster: editPoster.value,
    })
  ) {
    showEdit.value = false;
    failedImages.value.clear();
  }
}
async function imagePicked(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  (event.target as HTMLInputElement).value = '';
  if (!file) return;
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 2 * 1024 * 1024
  ) {
    editError.value = st('imageHint');
    return;
  }
  try {
    editPoster.value = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    editError.value = '';
  } catch {
    editError.value = st('failed');
  }
}
async function play(record: WatchRecord) {
  try {
    await chrome.tabs.create({ url: buildRecordResumeUrl(record) });
  } catch {
    message.error(t('options.records.openFailed'));
  }
}
function preferred(list: WatchRecord[]) {
  return [...list].sort((a, b) => b.lastWatchedAt - a.lastWatchedAt)[0]!;
}
function deleteSeries(series: { id: string; name: string }) {
  dialog.warning({
    title: st('deleteSeries'),
    content: st('deleteSeriesHint').replace('{name}', () => series.name),
    positiveText: t('common.confirm'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      const deleted = await mutate({ action: 'deleteSeries', seriesId: series.id });
      if (deleted && active.value === series.id) active.value = null;
      return deleted;
    },
  });
}
function remove(keys: string[]) {
  const seriesId = active.value;
  if (!seriesId) return;
  dialog.warning({
    title: st('remove'),
    content: st('removeHint'),
    positiveText: t('common.confirm'),
    negativeText: t('common.cancel'),
    onPositiveClick: () => mutate({ action: 'remove', seriesId, keys }),
  });
}
const draft = ref<{ seriesId: string; keys: string[]; season: string; episode: string } | null>(null);
const editLabel = computed(() => st('season') + ' / ' + st('episode'));
function editEpisode(row: (typeof episodes.value)[number]) {
  if (!active.value) return;
  draft.value = { seriesId: active.value, keys: [...row.keys], season: String(row.season || ''), episode: String(row.episode ?? '') };
}
const episodeOptions = computed(() => [...new Set((current.value?.episodes ?? [])
  .filter(row => row.season === Number(draft.value?.season) && row.episode !== null)
  .map(row => String(row.episode)))]);
async function saveEpisode() {
  if (!draft.value) return;
  const edit = draft.value;
  if ([edit.season, edit.episode].some(value => value && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1))) {
    message.error(st('invalidNumber'));
    return;
  }
  if (await mutate({ action: 'editEpisode', seriesId: edit.seriesId, keys: edit.keys, season: Number(edit.season), episode: Number(edit.episode) || null })) {
    season.value = Number(edit.season);
    draft.value = null;
  }
}
</script>
<template>
  <NCard class="series-panel">
    <NAlert v-if="loadError" type="error" style="margin-bottom: 16px"
      >{{ st('loadFailed') }}
      <NButton size="small" @click="load">{{
        t('common.retry')
      }}</NButton></NAlert
    >
    <template v-if="!active || !current">
      <div class="series-filter-row">
      <NRadioGroup
        v-model:value="status"
        :aria-label="t('options.records.watchStatus')"
        ><NRadioButton value="all">{{ t('common.all') }}</NRadioButton
        ><NRadioButton value="watching">{{
          t('options.records.watching')
        }}</NRadioButton
        ><NRadioButton value="completed">{{
          t('options.records.completed')
        }}</NRadioButton></NRadioGroup
      >
      <NInput
          v-model:value="query"
          clearable
          :placeholder="st('search')"
          class="series-search"
        /><NButton
          @click="
            query = '';
            status = 'all';
            page = 1;
            refresh();
          "
          >{{ t('options.records.reset') }}</NButton
        >
      </div>
      <NSpin :show="querying" :description="st('querying')">
      <div v-if="paged.length" class="series-grid">
        <NCard
          v-for="series in paged"
          :key="series.id"
          size="small"
          hoverable
          class="series-card"
        >
          <button
            class="poster-button"
            :aria-label="series.name"
            @click="open(series.id)"
          >
            <img
              v-if="series.cover && !failedImages.has(series.id)"
              :src="series.cover"
              :alt="series.name"
              @error="failedImages.add(series.id)"
            /><span v-else class="poster-placeholder"
              ><svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8" cy="8" r="1.5" />
                <path d="m3 17 5-5 4 4 3-3 6 6" /></svg
              >{{ st('noPoster') }}</span
            >
          </button>
          <NTooltip :delay="200">
            <template #trigger>
              <NButton class="series-action series-card-delete" circle :bordered="false" color="rgba(0, 0, 0, 0.6)" text-color="#fff" :aria-label="st('deleteSeries')" :disabled="busy" @click="deleteSeries(series)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </NButton>
            </template>
            {{ st('deleteSeries') }}
          </NTooltip>
          <div class="series-card-info">
            <strong class="series-name">{{ series.name }}</strong>
            <NSpace :size="6"
              ><NButton
                v-for="s in series.seasons"
                :key="s"
                size="tiny"
                @click="open(series.id, s)"
                >{{ seasonLabel(s) }}</NButton
              ></NSpace
            ><NText depth="3" class="series-count"
              >{{ st('recorded') }} {{ series.episodes.length }}
              {{ st('episodes') }}</NText
            >
          </div>
        </NCard>
      </div>
      <NEmpty
        v-else-if="loaded"
        :description="groups.length ? st('noMatches') : st('empty')"
        style="padding: 60px 0"
      />
      <div v-if="filtered.length" class="series-pagination">
        <NPagination
          v-model:page="page"
          v-model:page-size="pageSize"
          :item-count="filtered.length"
          :page-sizes="[10, 12, 20, 50]"
          :page-slot="7"
          show-size-picker
          ><template #prefix
            >{{ st('total') }} {{ filtered.length }} {{ st('units') }}</template
          ></NPagination
        >
      </div>
      </NSpin>
    </template>
    <template v-else>
      <div class="series-detail-head">
        <NButton @click="active = null">{{ t('common.back') }}</NButton>
        <h2>{{ current.name }}</h2>
      </div>
      <NText v-if="current.year" depth="3">{{ current.year }}</NText>
      <div class="series-detail-toolbar">
        <NRadioGroup v-model:value="season" :aria-label="st('season')">
          <NRadioButton v-for="s in current.seasons" :key="s" :value="s">{{ seasonLabel(s) }}</NRadioButton>
        </NRadioGroup>
        <NButton class="series-detail-actions" @click="edit">{{ st('edit') }}</NButton>
      </div>
      <NEmpty v-if="!episodes.length" :description="st('noRecords')" />
      <NSpace v-else vertical :size="8"
        ><NCard
          v-for="episode in episodes"
          :key="episode.identity"
          size="small"
          class="episode-card"
          ><div class="episode-row">
            <div class="episode-main">
              <strong v-if="episode.episode == null">{{ preferred(episode.records).title }}</strong>
              <strong v-else>{{ st('episode') }} {{ episode.episode }}{{ episode.part }}</strong
              ><NTag
                v-if="episode.records.some(isRecordCompleted)"
                type="success"
                size="small"
                >{{ t('options.records.completed') }}</NTag
              ><NText depth="3" style="display: block; font-size: 12px"
                >{{ preferred(episode.records).platformName }} ·
                {{ formatTime(preferred(episode.records).currentTime) }} /
                {{ formatTime(preferred(episode.records).duration) }}</NText
              ><NProgress
                :percentage="
                  +(preferred(episode.records).progress * 100).toFixed(1)
                "
                :show-indicator="false"
                :height="4"
                color="#4361ee"
              />
            </div>
            <NSpace
              ><NButton
                type="primary"
                class="series-action"
                :aria-label="
                  t(
                    isRecordCompleted(preferred(episode.records))
                      ? 'options.records.replay'
                      : 'common.continueWatching',
                  )
                "
                @click="play(preferred(episode.records))"
                ><svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="m8 5 12 7-12 7Z" /></svg></NButton
              >
              <NTooltip :delay="200">
            <template #trigger>
              <NButton class="series-action" :aria-label="editLabel" :disabled="busy" @click="editEpisode(episode)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m15 5 4 4M4 20l4-1L20 7l-4-4L4 15Z" />
              </svg>
            </NButton>
            </template>
            {{ editLabel }}
          </NTooltip>
              <NTooltip :delay="200">
                <template #trigger>
                  <span class="action-trigger"><NButton class="series-action" :aria-label="st('remove')" :disabled="busy" @click="remove(episode.keys)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 7h7l2-3h8v16H3Zm5.5 6.5h7" />
                  </svg>
                </NButton></span>
                </template>
                {{ st('remove') }}
              </NTooltip>
            </NSpace
            >
          </div>
          <NCollapse v-if="episode.records.length > 1" style="margin-top: 12px"
            ><NCollapseItem
              :title="`${st('sources')} (${episode.records.length})`"
              ><div
                v-for="record in episode.records"
                :key="record.id"
                class="source-row"
              >
                <div class="source-info">
                  <NButton text class="source-title" @click="play(record)">
                    {{ record.title || record.url }}
                  </NButton>
                  <NText depth="3"
                  >{{ record.platformName }} ·
                  {{
                    isRecordCompleted(record)
                      ? t('options.records.completed')
                      : formatTime(record.currentTime)
                  }}</NText>
                </div>
              </div></NCollapseItem
            ></NCollapse
          ></NCard
        ></NSpace
      >
    </template>
  </NCard>
  <NModal
    v-model:show="showEdit"
    preset="card"
    :title="st('edit')"
    style="width: min(520px, calc(100vw - 32px))"
    :closable="!busy"
    :mask-closable="!busy"
    :close-on-esc="!busy"
    ><NSpace vertical :size="16"
      ><label
        >{{ st('name')
        }}<NInput
          v-model:value="editName"
          :maxlength="120"
          :disabled="busy" /></label
      ><label
        >{{ st('year')
        }}<NInput
          v-model:value="editYear"
          :maxlength="20"
          :disabled="busy" /></label
      ><NSpace align="center"
        ><NButton :disabled="busy" @click="upload?.click()">{{
          st('upload')
        }}</NButton
        ><NButton v-if="editPoster" :disabled="busy" @click="editPoster = ''">{{
          t('common.reset')
        }}</NButton
        ><NText depth="3">{{ st('imageHint') }}</NText
        ><input
          ref="upload"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          @change="imagePicked" /></NSpace
      ><img
        v-if="editPoster"
        :src="editPoster"
        class="edit-poster"
        :alt="st('poster')"
      /><NAlert v-if="editError" type="error">{{ editError }}</NAlert
      ><NSpace justify="end"
        ><NButton :disabled="busy" @click="showEdit = false">{{
          t('common.cancel')
        }}</NButton
        ><NButton type="primary" :loading="busy" @click="saveEdit">{{
          t('common.save')
        }}</NButton></NSpace
      ></NSpace
    ></NModal
  >
  <NModal :show="!!draft" preset="card" :title="editLabel" style="width: min(420px, calc(100vw - 32px))"
    :closable="!busy" :mask-closable="!busy" :close-on-esc="!busy" @update:show="draft = null">
    <NSpace v-if="draft" vertical :size="16">
      <label>{{ st('season') }}<NAutoComplete v-model:value="draft.season" :disabled="busy" :get-show="() => true"
        :options="current?.seasons.filter(s => s > 0).map(String)" :placeholder="st('optional')" /></label>
      <label>{{ st('episode') }}<NAutoComplete v-model:value="draft.episode" :disabled="busy" :get-show="() => true"
        :options="episodeOptions" :placeholder="st('optionalEpisode')" /></label>
      <NSpace justify="end">
        <NButton :disabled="busy" @click="draft = null">{{ t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="busy" @click="saveEpisode">{{ t('common.save') }}</NButton>
      </NSpace>
    </NSpace>
  </NModal>
</template>
<style scoped>
.series-panel {
  border: 1px solid var(--layout-border);
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}
.series-panel :deep(> .n-card__content) {
  padding: 24px;
}
.series-grid {
  display: grid;
  max-width: 632px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 176px), 200px));
  gap: 16px;
  align-items: start;
}
.series-card {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
}
.series-card :deep(> .n-card-content) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: 0;
  padding: 0;
}
.series-card-delete {
  position: absolute;
  top: 8px;
  right: 8px;
}
@media (hover: hover) {
  .series-card-delete {
    opacity: 0;
    pointer-events: none;
  }
  .series-card:hover .series-card-delete,
  .series-card:focus-within .series-card-delete {
    opacity: 1;
    pointer-events: auto;
  }
}
.poster-button {
  display: block;
  width: 100%;
  aspect-ratio: 2 / 3;
  border-radius: 0;
  overflow: hidden;
  padding: 0;
  border: 0;
  background: var(--muted-panel);
  color: inherit;
  cursor: pointer;
}
.poster-button img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.poster-placeholder {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  opacity: 0.5;
  font-size: 12px;
}
.poster-placeholder svg {
  width: 32px;
  height: 32px;
}
.series-card-info {
  padding: 10px 12px;
  min-width: 0;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.series-name {
  font-size: 14px;
  overflow-wrap: anywhere;
}
.series-count {
  display: block;
  font-size: 12px;
  margin-top: auto;
}
.series-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
  font-size: 14px;
}
.series-pagination :deep(.n-pagination) {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
.series-filter-row { display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:16px; }
.series-filter-row > .n-radio-group { flex-shrink:0; }
.series-search { width:240px; min-width:140px; max-width:240px; flex:1; }
.series-detail-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.series-detail-head h2 {
  font-size: 20px;
  margin: 0;
  overflow-wrap: anywhere;
}
.series-detail-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 12px 0 16px;
}
.series-detail-toolbar :deep(.n-radio-group) {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  row-gap: 4px;
}
.series-detail-actions { flex-shrink: 0; }
.episode-row {
  display: flex;
  gap: 16px;
  align-items: center;
  flex-wrap: wrap;
}
.episode-main {
  flex: 1;
  min-width: 150px;
}
.episode-main strong {
  margin-right: 12px;
}
.episode-main .n-progress {
  margin-top: 8px;
}
.episode-card {
  border-radius: 12px;
}
.source-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.action-trigger { display: inline-flex; }
.source-info {
  display: grid;
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.source-title {
  justify-self: start;
  max-width: 100%;
  white-space: normal;
  text-align: left;
}
.source-title:hover,
.source-title:focus-visible {
  text-decoration: underline;
}
.series-action {
  width: 36px;
  height: 36px;
  padding: 0;
}
.series-action svg {
  width: 18px;
  height: 18px;
}
.edit-poster {
  width: 96px;
  height: 144px;
  object-fit: cover;
}
button:focus-visible {
  outline: 2px solid #4361ee;
  outline-offset: 2px;
}
@media (max-width: 600px) {
  .series-panel :deep(> .n-card__content) {
    padding: 16px;
  }
  .series-grid {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 140px), 1fr));
    gap: 12px;
  }
  .series-card {
    max-width: 200px;
  }
}
</style>
