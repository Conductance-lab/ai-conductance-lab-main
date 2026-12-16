# 电导实验室·AI知识库

电导实验室的公开教学资料库。普通网页统一显示知识库首页，首页只负责复制站点地址，不调用 AI，也不展示目录。AI 和其他读者可从任何 HTML 页中的静态链接找到 [AI 检索入口][llms] 和 [教学资料目录][catalog]，无需执行 JavaScript。目录与课程原文也可由人直接打开，站点不区分访客身份。

- [GitHub Pages 首页][home]
- [AI 检索入口][llms]：`llms.txt`
- [教学资料目录][catalog]：`kb/index.txt`，另有 [JSON 目录][json]

新库从空目录开始。旧 AI Class 数据保留在原项目及 `conductance-lab-signal/archive/aiclass-center/`，不发布到这个仓库，也不进入新库目录。「一点就会」已停更。

## 更新课程

以 [AGENTS.md](AGENTS.md) 为准。在 `docs/kb/<series-slug>/<lesson-slug>.txt` 放一份 UTF-8 文本，不另建课程元数据。修改后执行：

```sh
node tools/build.mjs
node tools/build.mjs --check
node --test
```

使用 Node.js 20 或更高版本，无需安装项目依赖。构建更新两个总目录、课程 HTML 入口、404 回退页及站点地图。把课程文本与这些生成结果一起提交到 `main`，GitHub Pages 自动发布 `main:/docs`。日常更新不需要手动上传，也不需要添加 AI 密钥。

网页模板是 [src/index.html](src/index.html)，前端资源在 `docs/`。本地可直接打开 [docs/index.html](docs/index.html)。GitHub Pages 的发布基址在 [site.config.json](site.config.json)。更换域名时要更新基址和课件末尾的目录链接，再统一构建。首页的品牌字样保留 `ai.conductance-lab.xyz`，点击复制的是当前配置的有效发布地址。

## EdgeOne Pages

部署源使用本仓库的 `main` 分支，根目录选仓库根目录，不选 `docs`。仓库根目录的 [edgeone.json](edgeone.json) 指定安装命令 `npm ci`、构建命令 `npm run build:edgeone`、输出目录 `./dist`。项目没有第三方依赖，不需要环境变量。

EdgeOne 构建读取 [site.config.json](site.config.json) 的 `edgeoneUrl`，生成适用于 `ai.conductance-lab.xyz` 的首页、404 页和资料索引；不会改写 `docs/` 或改变 GitHub Pages。课程源文件末尾仍使用 `url` 指定的 GitHub Pages 目录地址，EdgeOne 产物中的末尾链接会自动改为同域目录地址。要切换正式流量，先确认 EdgeOne 的新部署可以访问，再核对自定义域名是否已指向该项目。

[home]: https://conductance-lab.github.io/ai-conductance-lab-main/
[llms]: https://conductance-lab.github.io/ai-conductance-lab-main/llms.txt
[catalog]: https://conductance-lab.github.io/ai-conductance-lab-main/kb/index.txt
[json]: https://conductance-lab.github.io/ai-conductance-lab-main/kb/index.json
