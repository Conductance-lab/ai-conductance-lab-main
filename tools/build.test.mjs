import assert from 'node:assert/strict'
import { copyFile, mkdir, mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { build } from './build.mjs'

const base = 'https://example.org/project/'
const course = [
  '# 数字电路入门',
  '系列：电子基础',
  '',
  '认识常见的数字逻辑电平。',
  '',
  `知识库目录：${base}kb/index.txt`,
  '',
].join('\n')

async function fixture(t) {
  const temp = resolve(tmpdir())
  const root = await mkdtemp(join(temp, 'conductance-kb-'))
  assert.equal(dirname(root), temp)
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'src'))
  await copyFile(new URL('../src/index.html', import.meta.url), join(root, 'src/index.html'))
  await writeFile(join(root, 'site.config.json'), JSON.stringify({ url: base }))
  return root
}

test('creates empty indices and a discovery page even for an unknown path', async t => {
  const root = await fixture(t)
  assert.deepEqual(await build(root), { series: 0, courses: 0 })
  assert.deepEqual(await build(root, { check: true }), { series: 0, courses: 0 })
  const fallback = await readFile(join(root, 'docs/404.html'), 'utf8')
  assert.match(fallback, /<base href="\/project\/">/)
  assert.match(fallback, /href="\.\/llms\.txt"/)
  assert.match(fallback, /data-site-url="https:\/\/example\.org\/project\/"/)
  assert.match(await readFile(join(root, 'docs/kb/index.txt'), 'utf8'), /没有已发布的课程/)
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
  const catalog = JSON.parse(await readFile(join(root, 'docs/kb/index.json'), 'utf8'))
  assert.equal(catalog.series[0].courses[0].text, link)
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
