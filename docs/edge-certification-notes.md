# Microsoft Edge Add-ons certification notes

Version 0.0.14 reference, updated 2026-10-20. Historical submitted notes remain in `output/edge-store/reviewer-notes-submitted-0.0.13.txt`. Version 0.0.14 was submitted on 2026-10-20; dashboard status: In review. The exact 1,952-character submitted text is saved in `output/edge-store/reviewer-notes-submitted-0.0.14.txt`.

Use the following text in the private certification notes field. It is within 2,000 characters. Supply cloud test credentials separately in private fields.

```text
VideoTracker saves and restores video progress. Local use needs no account. Auto Record is off by default; encrypted sync is optional.

1. On first install, follow or skip the four-step tour. Open a supported video on YouTube, Bilibili, iQIYI or Tencent Video and start playback. Save with the assigned manual shortcut (suggested Ctrl+Shift+V; Command+Shift+V on Mac). Assign a shortcut in the browser's extension shortcut settings if needed.
2. Open the popup: unfinished videos appear. Resume a record in a supported player. Open records, search titles/episodes and filter dates. Switch Watching/Completed, mark completed without losing position, then use Watch again to open from the beginning. Test individual and batch deletion with disposable data.
3. Enable Auto Record with a 30-second threshold. Play a NEW video for 30 actual seconds; paused/buffering/seek time does not count. Pause to save progress. Existing records keep updating even with Auto Record off.
4. In Site exclusions, add a domain or HTTP/HTTPS URL. New automatic records stop for its domain/subdomains; existing records keep tracking and manual saving works. Remove the rule to restore additions when Auto Record is on.
5. Optional sync: sign in, set a separate sync password, sync, then unlock/sync in another profile with the same password. Test deletion propagation. Sign-out keeps local records; uninstall does not delete cloud data. Use disposable data for reset tests.
6. Report an issue without signing in: up to 500 characters, one optional PNG/JPG/WebP up to 5 MB, optional email. Cancel first-use consent to send nothing; confirm with disposable test content. Network failures keep the draft.

Feedback is readable by the developer and separate from encrypted sync. Remote thumbnails can load with sync off. See the privacy policy for account/connection data and deletion requests. Supply sync test credentials only in private review fields.
```

## 剧集汇总验证

1. 在记录管理页多选记录并归入新剧集，季数和集号留空也可保存。
2. 将同一记录加入另一部剧集，确认两个剧集均显示这条记录。
3. 在剧集详情中编辑季数和集号，打开来源标题并验证播放页。
4. 移除最后一条记录，确认空剧集仍保留。删除剧集后，在记录管理页确认原始记录仍可查看。
5. 在云端同步说明中核对剧集资料与归类仅保存在本机。
