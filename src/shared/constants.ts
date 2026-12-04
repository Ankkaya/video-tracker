import type { Settings } from './types';

/** 默认设置 */
export const DEFAULT_SETTINGS: Settings = {
  autoRecord: false,
  autoSync: false,
  threshold: 30,
  shortcut: 'Ctrl+Shift+V',
  siteRules: [],
};

/** 心跳间隔（毫秒） */
export const HEARTBEAT_INTERVAL = 5000;
export const PROGRESS_SAVE_INTERVAL = 30000;

/** 可选阈值列表（秒） */
export const THRESHOLD_OPTIONS = [0, 10, 30, 60, 120];

/** 平台显示名称映射 */
export const PLATFORM_NAMES: Record<string, string> = {
  bilibili: 'B站',
  youtube: 'YouTube',
  iqiyi: '爱奇艺',
  vqq: '腾讯视频',
};

/** 存储键名 */
export const STORAGE_KEYS = {
  RECORDS: 'video_tracker_records',
  DELETED_RECORDS: 'video_tracker_deleted_records',
  SETTINGS: 'video_tracker_settings',
  SYNC_META: 'video_tracker_sync_meta',
  AUTH_META: 'video_tracker_auth_meta',
  AUTH_PENDING: 'video_tracker_auth_pending',
  ENCRYPTION_DEVICE_KEY: 'video_tracker_encryption_device_key',
  FEATURE_TOUR: 'video_tracker_feature_tour',
  STORE_REVIEW: 'video_tracker_store_review',
} as const;

/** 消息类型 */
export const MSG = {
  UPDATE_SERIES_LIBRARY: 'UPDATE_SERIES_LIBRARY',
  MATCH_VIDEO: 'MATCH_VIDEO',
  SET_RECORD_COMPLETED: 'SET_RECORD_COMPLETED',
  HEARTBEAT: 'HEARTBEAT',
  MANUAL_SAVE: 'MANUAL_SAVE',
  PAGE_UNLOAD: 'PAGE_UNLOAD',
  VIDEO_CHANGED: 'VIDEO_CHANGED',
  MANUAL_SAVE_REQUEST: 'MANUAL_SAVE_REQUEST',
  AUTO_SAVED: 'AUTO_SAVED',
  GET_RECORDS: 'GET_RECORDS',
  CLAIM_STORE_REVIEW: 'CLAIM_STORE_REVIEW',
  SNOOZE_STORE_REVIEW: 'SNOOZE_STORE_REVIEW',
  DELETE_RECORD: 'DELETE_RECORD',
  GET_SETTINGS: 'GET_SETTINGS',
  UPDATE_SETTINGS: 'UPDATE_SETTINGS',
  SET_SITE_RULE: 'SET_SITE_RULE',
  GET_ALL_RECORDS: 'GET_ALL_RECORDS',
  DELETE_RECORDS: 'DELETE_RECORDS',
  /** Popup 手动添加当前页面记录（不依赖 content script） */
  MANUAL_ADD_RECORD: 'MANUAL_ADD_RECORD',
  /** Content Script 请求 Background 探测 iframe 中的 video */
  PROBE_IFRAME_VIDEO: 'PROBE_IFRAME_VIDEO',
  /** Content Script 请求 Background 在当前 frame 的 MAIN world 安装播放器桥接 */
  INSTALL_MAIN_BRIDGE: 'INSTALL_MAIN_BRIDGE',
  /** Popup 请求 Content Script 启动 DOM 选择器模式 */
  START_PICKER: 'START_PICKER',
  /** Content Script 通知 Background 选择完成的结果 */
  PICKER_RESULT: 'PICKER_RESULT',
  /** Content Script 从回调页面提取的认证 token */
  AUTH_CALLBACK: 'AUTH_CALLBACK',
} as const;
