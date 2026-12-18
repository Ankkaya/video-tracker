<!-- fix shortcuts not-recording -->

# 按快捷键没有反应怎么办？

浏览器可能没有分配默认组合键，也可能有其他扩展在使用相同按键。先查看当前实际绑定。

## 检查快捷键冲突

1. 在「插件设置」找到手动记录快捷键，点击「修改」。
2. 也可以在地址栏打开 chrome://extensions/shortcuts 或 edge://extensions/shortcuts，找到 VideoTracker 的手动记录命令。
3. 选择未占用的组合键，回到普通视频网页播放视频，移开输入框焦点，再按新组合键。

![查看当前快捷键，使用右侧修改入口](settings)

## 按键有效但列表没有新增？

同一个视频可能更新已有记录。暂停播放，再核对原记录的进度。若其他网站能记录，只有特定网站失败，请检查该网站的播放器兼容性。

# Fix a shortcut that does nothing

The browser may leave a shortcut unassigned or give it to another extension. Check the actual binding first.

## Resolve a conflict

1. In Settings find the manual recording shortcut and choose the edit action.
2. Alternatively open chrome://extensions/shortcuts or edge://extensions/shortcuts and locate the VideoTracker command.
3. Assign an unused combination, play a video on a normal webpage, move focus outside input fields and try the new keys.

![Check the current binding and its edit action](settings)

## No new row after saving?

Saving the same video can update an existing record. Pause and compare the timestamp. If only one site fails, check whether that player is supported.
