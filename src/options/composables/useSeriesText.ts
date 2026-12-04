import { useI18n } from 'vue-i18n';
const labels = {
  querying: ['正在查询...', 'Searching...'],
  recordUnits: ['条记录', 'records'],
  recordsHelp: ['记录管理说明', 'About watch records'],
  help: ['剧集说明', 'About series'],
  title: ['剧集汇总', 'Series'],
  subtitle: [
    '按剧集整理和查看已有观看记录',
    'Organize existing watch records by series',
  ],
  assign: ['归入剧集', 'Assign to series'],
  name: ['剧集名称', 'Series name'],
  nameHint: ['选择已有剧集或输入新名称', 'Select a series or enter a new name'],
  createHint: [
    '输入新名称，确认归类时将同时创建剧集。',
    'A new name creates a series when you confirm.',
  ],
  season: ['季数', 'Season'],
  assignedTo: ['已归类', 'Assigned'],
  invalidNumber: ['季数和集号可留空，填写时请输入正整数。', 'Leave season and episode blank or enter positive whole numbers.'],
  optional: ['选填', 'Optional'],
  optionalEpisode: ['集数（选填）', 'Episode (optional)'],
  unseasoned: ['未分季', 'Unseasoned'],
  episode: ['集数', 'Episode'],
  createAssign: ['创建并归类', 'Create and assign'],
  confirmAssign: ['确认归类', 'Assign'],
  empty: ['暂无剧集', 'No series yet'],
  noRecords: ['暂无观看记录', 'No watch records yet'],
  goRecords: ['前往记录管理', 'Go to records'],
  emptyHint: [
    '在记录管理中选择记录，归入已有剧集或创建剧集。',
    'Select records and assign them to an existing or new series.',
  ],
  search: ['搜索剧集名称...', 'Search series...'],
  noMatches: ['没有符合条件的剧集', 'No matching series'],
  recorded: ['已记录', 'Recorded'],
  episodes: ['集', 'episodes'],
  total: ['共', 'Total'],
  units: ['部', 'series'],
  note: [
    '仅显示已记录的集数，不包含未观看的集数。',
    'Only recorded episodes are shown.',
  ],
  edit: ['编辑资料', 'Edit details'],
  year: ['年份', 'Year'],
  poster: ['封面', 'Poster'],
  noPoster: ['暂无封面', 'No poster'],
  upload: ['上传图片', 'Upload image'],
  imageHint: ['PNG / JPG / WebP，不超过 2 MB', 'PNG / JPG / WebP, up to 2 MB'],
  add: ['添加已有记录', 'Add existing records'],
  merge: ['合并剧集', 'Merge series'],
  source: ['待合并剧集', 'Series to merge'],
  mergeHint: [
    '请确认是同一作品，且季数和集数编排一致。合并后各来源的进度独立保留。',
    'Confirm the same work and matching season/episode numbering. Source progress stays separate.',
  ],
  confirmMerge: ['确认合并', 'Merge'],
  remove: ['移出剧集', 'Remove from series'],
  deleteSeries: ['删除剧集', 'Delete series'],
  deleteSeriesHint: ['删除「{name}」？观看记录会保留在记录管理中。', 'Delete “{name}”? Its watch records will remain in Records.'],
  removeHint: [
    '确认将这一集的所有来源移出剧集？原观看记录会保留。',
    'Remove all sources of this episode from the series? Watch records are kept.',
  ],
  saved: ['已保存', 'Saved'],
  failed: ['操作失败，请重试。', 'Could not save. Please retry.'],
  loadFailed: [
    '暂时无法读取剧集，请重试。',
    'Unable to load series. Please retry.',
  ],
  invalid: [
    '请填写剧名并至少选择一条记录。',
    'Enter a name and select at least one record.',
  ],
  preserve: [
    '归类后保留原始链接和观看进度。',
    'Original links and playback progress are preserved.',
  ],
  local: [
    '剧集资料和归类仅保存在当前设备。',
    'Series details and assignments are stored on this device only.',
  ],
  sources: ['来源', 'Sources'],
  missing: ['记录已删除，请重新选择。', 'Records were deleted. Select again.'],
} as const;
export function useSeriesText() {
  const { locale } = useI18n();
  const st = (key: keyof typeof labels) =>
    labels[key][locale.value.startsWith('zh') ? 0 : 1];
  const seasonLabel = (n: number) =>
    n
      ? locale.value.startsWith('zh')
        ? `第 ${n} 季`
        : `Season ${n}`
      : st('unseasoned');
  return { st, seasonLabel };
}
