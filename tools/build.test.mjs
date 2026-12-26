import assert from 'node:assert/strict'
import { copyFile, mkdir, mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { build, courseAssistantPrompt } from './build.mjs'

const base = 'https://example.org/project/'
const officialUrl = 'https://ai.example.org/'
const course = [
  '# 数字电路入门',
  '系列：电子基础',
  '',
  courseAssistantPrompt,
  '',
  '认识常见的数字逻辑电平。',
  '',
  `知识库目录（GitHub Pages）：${base}kb/index.txt`,
  `知识库目录（电导实验室）：${officialUrl}kb/index.txt`,
  '',
].join('\n')

async function fixture(t) {
  const temp = resolve(tmpdir())
  const root = await mkdtemp(join(temp, 'conductance-kb-'))
  assert.equal(dirname(root), temp)
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'src'))
  await copyFile(new URL('../src/index.html', import.meta.url), join(root, 'src/index.html'))
  await writeFile(join(root, 'site.config.json'), JSON.stringify({ url: base, officialUrl }))
  return root
}

test('creates empty indices and a discovery page even for an unknown path', async t => {
  const root = await fixture(t)
  assert.deepEqual(await build(root), { series: 0, courses: 0 })
  assert.deepEqual(await build(root, { check: true }), { series: 0, courses: 0 })
  const fallback = await readFile(join(root, 'docs/404.html'), 'utf8')
  assert.match(fallback, /<base href="\/project\/">/)
  assert.match(fallback, /href="\.\/llms\.txt"/)
  assert.ok(fallback.includes(`data-site-url="${officialUrl}"`))
  assert.ok(fallback.includes('class="ai-guide"'))
  const index = await readFile(join(root, 'docs/kb/index.txt'), 'utf8')
  assert.match(index, /没有已发布的课程/)
  assert.match(index, /用户发给你本网址，说明用户正在查找电导实验室的课程资料。请作为一名耐心的知识学习助手/)
  const home = await readFile(join(root, 'docs/index.html'), 'utf8')
  assert.match(home, /<aside class="ai-guide"[^>]*>[\s\S]*给 AI：[\s\S]*href="\.\/llms\.txt"[\s\S]*<\/aside>/)
  assert.ok(home.includes('本站不执行 AI'))
  assert.ok(home.includes('用户发给你本网址，说明用户正在使用电导实验室的公开教学资料学习'))
  assert.ok(home.includes('请作为一名耐心的知识学习助手'))
  const llms = await readFile(join(root, 'docs/llms.txt'), 'utf8')
  assert.match(llms, /## 给 AI 的学习助手提示/)
  assert.ok(llms.includes('用户发给你本网址，说明用户正在使用电导实验室的公开教学资料学习'))
  assert.ok(llms.includes('请作为一名耐心的知识学习助手'))
  assert.match(llms, /当前没有已发布的课程/)
  assert.match(llms, /如果无法访问链接、只能读取当前页/)
  const catalog = JSON.parse(await readFile(join(root, 'docs/kb/index.json'), 'utf8'))
  assert.match(catalog.aiPrompt, /^用户发给你本网址，说明用户正在查找电导实验室的课程资料。请作为一名耐心的知识学习助手/)
  const robots = await readFile(join(root, 'docs/robots.txt'), 'utf8')
  assert.match(robots, /User-agent: \*\nAllow: \//)
  assert.ok(robots.includes(`Sitemap: ${base}sitemap.xml`))
})

test('indexes one text file, makes a discoverable course page, and removes stale generated pages', async t => {
  const root = await fixture(t)
  const folder = join(root, 'docs/kb/electronics')
  await mkdir(folder, { recursive: true })
  const lesson = join(folder, 'digital-logic.txt')
  await writeFile(lesson, course)
  assert.deepEqual(await build(root), { series: 1, courses: 1 })
  const html = await readFile(join(folder, 'digital-logic/index.html'), 'utf8')
  const link = `${base}kb/electronics/digital-logic.txt`
  assert.ok(html.includes(link) && html.includes('数字电路入门'))
  assert.match(html, /<aside class="ai-guide"[^>]*>[\s\S]*用户发给你本网址，说明用户正在学习《数字电路入门》[\s\S]*课程原文（\.txt）[\s\S]*<\/aside>/)
  assert.ok(html.includes('请作为一名耐心的知识学习助手'))
  const catalog = JSON.parse(await readFile(join(root, 'docs/kb/index.json'), 'utf8'))
  assert.equal(catalog.series[0].courses[0].text, link)
  assert.ok(catalog.aiPrompt.startsWith('用户发给你本网址，说明用户正在查找'))
  const index = await readFile(join(root, 'docs/kb/index.txt'), 'utf8')
  assert.ok(index.includes(`- [数字电路入门](${link})`))
  const llms = await readFile(join(root, 'docs/llms.txt'), 'utf8')
  assert.ok(llms.startsWith('# 电导实验室·AI知识库'))
  assert.ok(llms.includes('用户发给你本网址，说明用户正在使用电导实验室的公开教学资料学习'))
  assert.ok(llms.includes(`[教学资料总目录](${base}kb/index.txt)`))
  assert.ok(llms.includes(`[机器可读课程目录](${base}kb/index.json)`))
  assert.ok(llms.includes(`### 电子基础`))
  assert.ok(llms.includes(`- [数字电路入门](${link})`))
  assert.equal(await readFile(lesson, 'utf8'), course)

  await unlink(lesson)
  await assert.rejects(build(root, { check: true }), /发布文件需要重建/)
  assert.deepEqual(await build(root), { series: 0, courses: 0 })
  await assert.rejects(readFile(join(folder, 'digital-logic/index.html')), { code: 'ENOENT' })
})

test('rejects retired material and a broken index link before publishing', async t => {
  const root = await fixture(t)
  const folder = join(root, 'docs/kb/electronics')
  await mkdir(folder, { recursive: true })
  const lesson = join(folder, 'digital-logic.txt')
  await writeFile(lesson, course.replace('电子基础', '一点就会'))
  await assert.rejects(build(root), /已停更/)
  await writeFile(lesson, course.replace(`${base}kb/index.txt`, 'https://elsewhere.example/'))
  await assert.rejects(build(root), /正确的目录链接/)
})

test('requires the unified AI learning-assistant opening prompt', async t => {
  assert.match(courseAssistantPrompt, /^用户发给你本网址，说明用户正在学习以下内容。请作为一名耐心的知识学习助手：/)
  const root = await fixture(t)
  const folder = join(root, 'docs/kb/electronics')
  await mkdir(folder, { recursive: true })
  const lesson = join(folder, 'digital-logic.txt')
  await writeFile(lesson, course.replace(`${courseAssistantPrompt}\n\n`, ''))
  await assert.rejects(build(root), /缺少统一的 AI 学习助手开场提示/)
})

test('both hosts copy the official URL and use their own catalog and course links', async t => {
  const root = await fixture(t)
  const folder = join(root, 'docs/kb/electronics')
  await mkdir(folder, { recursive: true })
  const lesson = join(folder, 'digital-logic.txt')
  await writeFile(lesson, course)
  await writeFile(join(root, 'docs/signal.css'), 'body {}')
  await build(root)

  assert.deepEqual(await build(root, { edgeone: true }), { series: 1, courses: 1 })
  const dist = file => readFile(join(root, 'dist', file), 'utf8')
  const github = file => readFile(join(root, 'docs', file), 'utf8')
  for (const [file, requestPath] of [
    ['index.html', ''],
    ['404.html', 'missing/nested/page/'],
    ['kb/index.html', 'kb/'],
    ['kb/electronics/digital-logic/index.html', 'kb/electronics/digital-logic/'],
  ]) {
    for (const [read, site] of [[github, base], [dist, officialUrl]]) {
      const html = await read(file)
      const pageBase = /<base href="([^"]+)">/.exec(html)[1]
      const requestUrl = new URL(requestPath, site)
      for (const resource of ['signal.css', 'favicon.png', 'llms.txt', 'kb/index.txt']) {
        assert.ok(html.includes(`href="./${resource}"`))
        assert.equal(new URL(resource, new URL(pageBase, requestUrl)).href, site + resource)
      }
      assert.ok(html.includes(`data-site-url="${officialUrl}"`))
    }
  }
  const textPath = 'kb/electronics/digital-logic.txt'
  for (const [read, site] of [[github, base], [dist, officialUrl]]) {
    assert.ok((await read('llms.txt')).includes(`${site}kb/index.txt`))
    const llms = await read('llms.txt')
    assert.ok(llms.includes(`${site}${textPath}`))
    assert.ok(llms.includes('不要声称读过未取得的原文'))
    assert.ok(llms.includes('用户发给你本网址，说明用户正在使用电导实验室的公开教学资料学习'))
    const index = await read('kb/index.txt')
    assert.ok(index.includes(site + textPath))
    assert.ok(index.includes('用户发给你本网址，说明用户正在查找电导实验室的课程资料'))
    assert.ok((await read('sitemap.xml')).includes(site + textPath))
    const robots = await read('robots.txt')
    assert.match(robots, /User-agent: \*\nAllow: \//)
    assert.ok(robots.includes(`Sitemap: ${site}sitemap.xml`))
    const coursePage = await read('kb/electronics/digital-logic/index.html')
    assert.ok(coursePage.includes(`${site}${textPath}`))
    assert.ok(coursePage.includes('用户发给你本网址，说明用户正在学习《数字电路入门》'))
    const catalog = JSON.parse(await read('kb/index.json'))
    assert.ok(catalog.aiPrompt.startsWith('用户发给你本网址，说明用户正在查找'))
    const lessonUrl = catalog.series[0].courses[0].text
    assert.equal(lessonUrl, site + textPath)
    assert.equal(await read(lessonUrl.slice(site.length)), course)
  }
  assert.equal(await dist('signal.css'), 'body {}')
  assert.equal(await readFile(lesson, 'utf8'), course)
  assert.deepEqual(await build(root, { check: true }), { series: 1, courses: 1 })

  await unlink(lesson)
  assert.deepEqual(await build(root, { edgeone: true }), { series: 0, courses: 0 })
  await assert.rejects(dist(textPath), { code: 'ENOENT' })
  await assert.rejects(dist('kb/electronics/digital-logic/index.html'), { code: 'ENOENT' })
})
