<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  NModal,
  NAutoComplete,
  NCheckbox,
  NButton,
  NSpace,
  NText,
  NAlert,
  useMessage,
} from 'naive-ui';
import type { WatchRecord } from '../../shared/types';
import {
  seriesRecordKey,
  episodeNumber,
  getSeriesLibrary,
  type SeriesLibrary,
} from '../../shared/seriesLibrary';
import { legacyEpisode } from '../../shared/episodeMetadata';
import { api } from '../composables/useApi';
import { useSeriesText } from '../composables/useSeriesText';
const props = defineProps<{
  show: boolean;
  records: WatchRecord[];
  initialName?: string;
  initialSeason?: number;
}>();
const emit = defineEmits<{ 'update:show': [boolean]; saved: [] }>();
const { t } = useI18n();
const { st } = useSeriesText();
const message = useMessage();
const name = ref('');
const season = ref('');
const busy = ref(false);
const error = ref('');
const library = ref<SeriesLibrary>({ series: [], links: [] });
const entries = ref<
  { record: WatchRecord; checked: boolean; episode: string }[]
>([]);
const existing = computed(() =>
  library.value.series.find(
    (s) => s.name.toLocaleLowerCase() === name.value.trim().toLocaleLowerCase(),
  ),
);
const options = computed(() => library.value.series.map(series => series.name));
const links = computed(() => library.value.links.filter(link => link.seriesId === existing.value?.id));
function numberOptions(values: (number | null)[]) {
  return [...new Set(values.filter((n): n is number => n !== null && n > 0))]
    .sort((a, b) => a - b).map(String);
}
const seasons = computed(() => numberOptions(links.value.map(link => link.season)));
const episodes = computed(() => numberOptions(links.value
  .filter(link => link.season === Number(season.value))
  .map(link => link.episode)));
function validNumber(value: string) {
  return !value || (/^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0);
}
const loading = ref(false);
watch(
  () => props.show,
  async (show, _, onCleanup) => {
    if (!show) return;
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    error.value = '';
    entries.value = [];
    name.value = '';
    season.value = '';
    loading.value = true;
    try {
      const data = await getSeriesLibrary();
      if (cancelled) return;
      library.value = data;
      const target = data.series.find(series => series.name === props.initialName);
      const names = new Map(data.series.map(series => [series.id, series.name]));
      const rows = props.records.map(record => {
        const memberships = data.links.filter(link => link.key === seriesRecordKey(record));
        const link = target ? memberships.find(link => link.seriesId === target.id) : memberships.length === 1 ? memberships[0] : undefined;
        const hint = record.episodeMetadata ?? legacyEpisode(record);
        return {
          record, checked: true,
          name: (link ? names.get(link.seriesId) : '') ?? '',
          season: link?.season ?? hint?.season ?? 0,
          episode: String((link ? link.episode : episodeNumber(record)) ?? ''),
        };
      });
      const first = rows[0];
      name.value = props.initialName ?? (first && rows.every(row => row.name === first.name) ? first.name : '');
      const sharedSeason = first && rows.every(row => row.season === first.season) ? first.season : 0;
      season.value = String((props.initialSeason ?? sharedSeason) || '');
      entries.value = rows;
    } catch {
      if (!cancelled) error.value = st('loadFailed');
    } finally {
      if (!cancelled) loading.value = false;
    }
  },
);
watch(existing, (target) => {
  if (loading.value || !entries.value.length) return;
  const byKey = new Map(links.value.map(link => [link.key, link]));
  const seasonValues = entries.value.map(entry => {
    const link = target && byKey.get(seriesRecordKey(entry.record));
    const hint = entry.record.episodeMetadata ?? legacyEpisode(entry.record);
    entry.episode = String((link ? link.episode : episodeNumber(entry.record)) ?? '');
    return link?.season ?? props.initialSeason ?? hint?.season ?? 0;
  });
  season.value = seasonValues.every(value => value === seasonValues[0]) ? String(seasonValues[0] || '') : '';
});
async function save() {
  const picked = entries.value.filter((e) => e.checked);
  if (
    !name.value.trim() ||
    !picked.length
  ) {
    error.value = st('invalid');
    return;
  }
  if (!validNumber(season.value) || picked.some(e => !validNumber(e.episode))) {
    error.value = st('invalidNumber');
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    await api.updateSeries({
      action: 'assign',
      name: name.value,
      season: Number(season.value) || null,
      entries: picked.map((e) => ({
        recordId: e.record.id,
        episode: Number(e.episode) || null,
      })),
    });
    message.success(st('saved'));
    emit('saved');
    emit('update:show', false);
  } catch {
    error.value = st('failed');
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <NModal
    :show="show"
    preset="card"
    :title="st('assign')"
    style="width: min(520px, calc(100vw - 32px))"
    :mask-closable="!busy"
    :closable="!busy"
    :close-on-esc="!busy"
    @update:show="emit('update:show', $event)"
  >
    <NSpace vertical :size="16">
      <label
        >{{ st('name')
        }}<NAutoComplete
          v-model:value="name"
          :get-show="() => true" :options="options"
          :placeholder="st('nameHint')"
          :disabled="busy || loading"
          :input-props="{ maxlength: 120 }"
      /></label>
      <NText depth="3">{{ st('createHint') }}</NText>
      <label
        >{{ st('season')
        }}<NAutoComplete
          v-model:value="season"
          :get-show="() => true" :options="seasons"
          :input-props="{ inputmode: 'numeric' }"
          :placeholder="st('optional')"
          :disabled="busy || loading"
      /></label>
      <div class="assignment-list">
        <div
          v-for="entry in entries"
          :key="entry.record.id"
          class="assignment-row"
        >
          <NCheckbox
            v-model:checked="entry.checked"
            :disabled="busy || loading"
            :aria-label="entry.record.title"
          />
          <div class="assignment-title">{{ entry.record.title }}</div>
          <NAutoComplete
            v-model:value="entry.episode"
            :get-show="() => true" :options="episodes"
            :input-props="{ inputmode: 'numeric' }"
            :disabled="busy || !entry.checked"
            :aria-label="st('episode')"
            :placeholder="st('optionalEpisode')"
          />
        </div>
      </div>
      <NAlert v-if="error" type="error">{{ error }}</NAlert>
      <NSpace justify="end"
        ><NButton :disabled="busy || loading" @click="emit('update:show', false)">{{
          t('common.cancel')
        }}</NButton
        ><NButton type="primary" :loading="busy" :disabled="loading || !entries.length" @click="save">{{
          name.trim() && !existing ? st('createAssign') : st('confirmAssign')
        }}</NButton></NSpace
      >
    </NSpace>
  </NModal>
</template>
<style scoped>
.assignment-list {
  max-height: 300px;
  overflow: auto;
}
.assignment-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 80px;
  gap: 12px;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid var(--layout-border);
}
.assignment-title {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 14px;
}
</style>
