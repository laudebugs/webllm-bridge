import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRIPT = fileURLToPath(new URL('../../.agents/skills/make-design-review/scripts/shoot.mjs', import.meta.url))
const page = (head, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8">${head}</head><body>${body}</body></html>`
const VIEWPORT = '<meta name="viewport" content="width=device-width,initial-scale=1">'

// Runs the script on a page, with its own temp folder so leftovers can be counted.
function shoot(html, env = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'shoot-test-'))
  writeFileSync(join(folder, 'page.html'), html)
  const run = spawnSync(process.execPath, [SCRIPT, join(folder, 'page.html'), join(folder, 'out')],
    { env: { ...process.env, TMPDIR: folder, ...env }, encoding: 'utf8', timeout: 90_000 })
  const leftovers = readdirSync(folder).filter((name) => name.startsWith('shoot-'))
  const readReport = () => readFileSync(join(folder, 'out', 'faults.json'), 'utf8')
  return { run, leftovers, readReport, remove: () => rmSync(folder, { recursive: true, force: true }) }
}

const probe = shoot(page(VIEWPORT, 'probe'))
const chromeIsMissing = probe.run.stderr.includes('Chrome not found')
probe.remove()
const skipReason = (typeof WebSocket === 'undefined' && 'needs Node 22') || (chromeIsMissing && 'no Chrome on this machine')
const options = { skip: skipReason }

test('a Chrome that dies at startup is reported and leaves no profile behind', { skip: typeof WebSocket === 'undefined' && 'needs Node 22' }, () => {
  const result = shoot(page(VIEWPORT, 'x'), { CHROME_PATH: '/usr/bin/false' })
  assert.equal(result.run.status, 1)
  assert.match(result.run.stderr, /Chrome exited/)
  assert.deepEqual(result.leftovers, [])
  result.remove()
})

test('dialogs, SVG links, thrown strings and named controls are handled', options, () => {
  const result = shoot(page(`${VIEWPORT}<meta name="color-scheme" content="light dark">`,
    `<p>Readable text</p><svg width="60" height="30"><a href="#a"><text x="0" y="20">go</text></a></svg>
     <button title="Close" style="width:40px;height:40px"></button>
     <button style="width:40px;height:40px"><svg aria-label="Search" width="20" height="20"></svg></button>
     <a href="#main" style="position:absolute;width:1px;height:1px;overflow:hidden;display:block">Skip</a>
     <script>alert('hi'); throw 'plain string'</script>`))
  assert.equal(result.run.status, 0, result.run.stderr)
  const report = result.readReport()
  assert.doesNotMatch(report, /1\.00:1/)
  assert.doesNotMatch(report, /title=\\"Close|aria-label=\\"Search|href=\\"#main/)
  assert.match(report, /plain string/)
  assert.deepEqual(result.leftovers, [])
  result.remove()
})

test('a missing viewport tag is named', options, () => {
  const result = shoot(page('', 'x'))
  assert.match(result.readReport(), /"viewportTagMissing": true/)
  result.remove()
})

test('a page that redefines browser functions cannot hide its faults', options, () => {
  const result = shoot(page(VIEWPORT, '<input><script>document.querySelectorAll = () => []</script>'))
  assert.match(result.readReport(), /<input>/)
  result.remove()
})

test('a page stuck in a loop fails instead of hanging', options, () => {
  const result = shoot(page(VIEWPORT, '<script>addEventListener("load", () => setTimeout(() => { for (;;) {} }))</script>'))
  assert.equal(result.run.status, 1)
  assert.match(result.run.stderr, /did not answer/)
  assert.deepEqual(result.leftovers, [])
  result.remove()
})

test('a URL with a fragment loads afresh for every view', options, () => {
  const folder = mkdtempSync(join(tmpdir(), 'shoot-test-'))
  // The page records its colour scheme only while loading, so a view that reuses the last load reports the wrong one.
  writeFileSync(join(folder, 'page.html'), page(VIEWPORT,
    '<script>const input = document.createElement("input"); input.name = matchMedia("(prefers-color-scheme: dark)").matches ? "loaded-dark" : "loaded-light"; document.body.append(input)</script>'))
  const url = `${pathToFileURL(join(folder, 'page.html')).href}#section`
  const run = spawnSync(process.execPath, [SCRIPT, url, join(folder, 'out')], { encoding: 'utf8', timeout: 40_000 })
  assert.equal(run.status, 0, run.stderr || 'timed out')
  const { views } = JSON.parse(readFileSync(join(folder, 'out', 'faults.json'), 'utf8'))
  assert.match(views['phone-dark'].fieldsWithoutLabel[0], /loaded-dark/)
  rmSync(folder, { recursive: true, force: true })
})

test('interrupting the script removes the Chrome profile', options, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'shoot-test-'))
  writeFileSync(join(folder, 'page.html'), page(VIEWPORT, 'x'))
  const child = spawn(process.execPath, [SCRIPT, join(folder, 'page.html'), join(folder, 'out')], { env: { ...process.env, TMPDIR: folder } })
  await new Promise((done) => setTimeout(done, 3000))
  const exited = new Promise((done) => child.once('exit', done))
  child.kill('SIGTERM')
  await exited
  assert.deepEqual(readdirSync(folder).filter((name) => name.startsWith('shoot-')), [])
  rmSync(folder, { recursive: true, force: true })
})
