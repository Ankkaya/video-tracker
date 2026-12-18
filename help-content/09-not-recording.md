<!-- fix auto-record threshold -->

# 为什么没有自动记录视频？

先区分「没有新增」和「弹窗里找不到」。完整记录页的已看完列表也可能有这条视频。

## 用一个新视频排查

1. 检查「插件设置」里的自动记录是否开启。换一个没保存过的视频，连续播放超过最低观看时长。
2. 打开「站点过滤」，检查当前域名及其上级域名是否在排除列表中。
3. 在视频页尝试手动保存，再到「记录管理」清空筛选条件，分别查找观看中和已看完。

![站点过滤列表，排除域名的子域名也会受影响](sites)

## 如何判断是哪一步出了问题？

手动保存成功时，优先核对自动记录开关、时长和排除规则。如果同一网站始终无法保存，换一个网站对照测试。反馈时说明浏览器版本、网站和操作步骤，避免附上私人链接。

# Why was a video not recorded?

Check both the full history and the popup. A finished video may already be in Completed.

## Test with a new video

1. Ensure automatic recording is on. Play an unsaved video continuously beyond the minimum time.
2. Check the site filter for the domain and any parent domain that might exclude it.
3. Try a manual save. Clear filters in Records and check both Watching and Completed.

![An excluded site also covers its subdomains](sites)

## Interpret the result

If manual saving works, review the switch, delay and exclusions. If one site always fails, try another as a control. Report your browser version, site and steps without sharing private links.
