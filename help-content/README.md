# 官网帮助中心

在项目根目录执行以下命令，Windows 可将 python3 换成 py。

    python3 scripts/build-help.py
    python3 scripts/check-help.py
    python3 -m http.server 8196 --bind 127.0.0.1 --directory landing

打开 http://127.0.0.1:8196/docs/ 或 /en/docs/。生成目录不提交，站点地图与文章一起提交。发布工作流会重新生成静态页面，并只在部署副本内注入统计代码。

每个网址的 lastmod 依据标题、摘要、正文、内容链接、配图和结构化数据更新。XML 注释保存内容指纹，请保留。部署优先对比线上上一版站点地图，本地构建对比工作区的站点地图。修改共享导航、页脚、统计代码或隐藏搜索索引不会刷新所有页面的时间。

复制同类文章，使用“序号-英文短名.md”命名。首行注释中依次写分类和相关文章短名。guides 生成到 /guides/，其余分类生成到 /docs/。正文先中文、再英文，各用一个一级标题。支持二级标题、段落、连续编号步骤、截图和预设链接，块之间空一行。图片短名对应 landing/assets/ 下带语言后缀的 PNG，部分来自构建时复制的插件截图。文章使用演示记录，勿提交私人浏览数据。

Umami 中 ai-referral 的 source 表示可识别的外部 AI 来源，install-link 的 channel 区分 chrome、edge 和 release。链接点击无法证明安装成功。
