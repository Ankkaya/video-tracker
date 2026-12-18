<!-- guides getting-started resume-failed -->

# Chrome 和 Edge 关闭标签页后如何断点续播？

浏览器历史可以找回网址。想找回关掉页面前的播放时间，可以先用 VideoTracker 保存进度，再通过记录打开原视频。

## 关闭标签页前后各做什么？

1. 在使用的浏览器里安装扩展，启用自动记录。若临时要关掉刚打开的视频，使用手动记录快捷键。
2. 暂停视频，从插件弹窗确认已有时间记录，再关闭标签页。
3. 下次打开同一浏览器配置文件，点击弹窗中的记录。在支持的播放器中，视频会回到保存位置。

![保存时间和总时长方便在关闭标签页前确认位置](popup)

## 从 Chrome 换到 Edge 呢？

两个浏览器各有自己的本地存储。需要跨浏览器使用时，在两边安装插件，用同一个插件账号开启并解锁加密同步。

# Resume playback after closing a Chrome or Edge tab

Browser history can recover a URL. For a playback position, save progress in VideoTracker and reopen the original video from its record.

## Before and after closing a tab

1. Install the extension and enable automatic recording. Use the shortcut if you must close a new video immediately.
2. Pause, confirm the timestamp in the popup and close the tab.
3. Next time, open the same browser profile and click the saved entry. Supported players seek to the saved position.

![Check elapsed time and duration before closing a tab](popup)

## Moving from Chrome to Edge?

Each browser has separate local storage. Install the extension in both and unlock encrypted sync using the same extension account.
