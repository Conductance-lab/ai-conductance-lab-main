# 教学资料维护约定

- 新增或更新课程前，先确定资料可以公开，核对系列和课名，确认不是重复课程。不要提交私有文档、凭据或未经确认的资料。
- 每节课只维护 `docs/kb/<series-slug>/<lesson-slug>.txt` 这一份 UTF-8 纯文本。两个 slug 都使用小写英文字母、数字和连字符。中文系列名、课名写进文件，不写进网址。
- 同一系列里的 `系列：` 值要一致。已发布的 slug 保持稳定；更新内容时编辑原文件，不另存一份，也不擅自重新排列旧路径。
- 不新增「一点就会」课程，不把旧 AI Class 归档或占位课程加进新目录。

格式如下。目录网址以 [site.config.json](site.config.json) 的 `url` 加 `kb/index.txt` 为准。

```text
# 课程标题
系列：系列显示名

在这里写完整、可独立阅读的正文。需要时标注来源与出处。

知识库目录：https://conductance-lab.github.io/ai-conductance-lab-main/kb/index.txt
```

新增、更新或移除课程后，运行 `node tools/build.mjs`、`node tools/build.mjs --check`、`node --test`。不要手改生成的目录、`llms.txt`、`sitemap.xml`、`404.html` 或任何发布用 `index.html`。修改首页应编辑 `src/index.html`，再生成发布文件。

提交时一并包含课件及其生成结果，避免 Pages 上的目录和正文不一致。合并到 `main` 后，检查 Pages 部署和实际课程链接。不要替用户修改域名、仓库可见性或发布设置。
