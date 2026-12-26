# 电导实验室·AI知识库

电导实验室的公开教学资料库。普通网页统一显示知识库首页，方便复制站点地址；首页不调用 AI，也不展示目录。页面源代码中以视觉隐藏、可被文本抽取和屏幕阅读器读取的静态文字说明“用户发来本网址是为了学习”，并要求 AI 作为耐心的知识学习助手查找、讲解和引用课程。每节课程 `.txt`、总目录、JSON 目录、课程入口和 `llms.txt` 都带有同一套开场与角色约定。AI 和其他读者可从任何 HTML 页中的静态链接找到 [AI 检索入口][llms] 和 [教学资料目录][catalog]，无需执行 JavaScript。目录与课程原文也可由人直接打开，站点不区分访客身份。

- [GitHub Pages 首页][home]
- [AI 检索入口][llms]：`llms.txt`，包含使用步骤和当前课程的原文直链
- [教学资料目录][catalog]：`kb/index.txt`，另有 [JSON 目录][json]

新库从空目录开始。旧 AI Class 数据保留在原项目及 `conductance-lab-signal/archive/aiclass-center/`，不发布到这个仓库，也不进入新库目录。「一点就会」已停更。

## 更新课程

以 [AGENTS.md](AGENTS.md) 为准。在 `docs/kb/<series-slug>/<lesson-slug>.txt` 放一份 UTF-8 文本，不另建课程元数据。修改后执行：

```sh
node tools/build.mjs
node tools/build.mjs --check
node --test
```

使用 Node.js 20 或更高版本，无需安装项目依赖。构建更新两个总目录、课程 HTML 入口、`llms.txt`、`robots.txt`、404 回退页及站点地图。把课程文本与这些生成结果一起提交到 `main`，GitHub Pages 自动发布 `main:/docs`。日常更新不需要手动上传，也不需要添加 AI 密钥。

每节课程在 `系列：` 后空一行，原样写入 [AGENTS.md](AGENTS.md) 规定的 AI 学习助手开场提示。构建脚本会逐字校验，缺少提示或改动后与统一模板不一致都会拒绝发布；措辞升级必须同时更新全部课程、生成入口、测试和规范。

网页模板是 [src/index.html](src/index.html)，前端资源在 `docs/`。本地可直接打开 [docs/index.html](docs/index.html)。两个站点的首页都复制 [site.config.json](site.config.json) 的 `officialUrl`，即 `https://ai.conductance-lab.xyz/`。GitHub Pages 仍从 `url` 读取自己的发布基址。

## EdgeOne Pages

部署源使用本仓库的 `main` 分支，根目录选仓库根目录，不选 `docs`。仓库根目录的 [edgeone.json](edgeone.json) 指定安装命令 `npm ci`、构建命令 `npm run build:edgeone`、输出目录 `./dist`。项目没有第三方依赖，不需要环境变量。

EdgeOne 构建使用 `officialUrl` 作为发布基址，生成适用于 `ai.conductance-lab.xyz` 的首页、404 页和资料索引。两个站点使用同一份课程正文，末尾各列一次 GitHub Pages 和自有域名的目录地址。

[home]: https://conductance-lab.github.io/ai-conductance-lab-main/
[llms]: https://conductance-lab.github.io/ai-conductance-lab-main/llms.txt
[catalog]: https://conductance-lab.github.io/ai-conductance-lab-main/kb/index.txt
[json]: https://conductance-lab.github.io/ai-conductance-lab-main/kb/index.json
