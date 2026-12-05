// Screenshots a page in headless Chrome and reports a few measurable faults.
// Usage: node shoot.mjs <url or .html file> <output folder>      (Node 22+, installed Chrome)
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
]
const REPLY_TIMEOUT_MS = 30_000

const PHONE_LIGHT = { name: 'phone-light', width: 390, height: 844, isMobile: true, scheme: 'light' }
const PHONE_DARK = { ...PHONE_LIGHT, name: 'phone-dark', scheme: 'dark' }
const VIEWS = [
  { name: 'narrow-320', width: 320, height: 700, isMobile: true, scheme: 'light' },
  PHONE_LIGHT,
  PHONE_DARK,
  { name: 'desktop-light', width: 1280, height: 800, isMobile: false, scheme: 'light' },
  { name: 'desktop-dark', width: 1280, height: 800, isMobile: false, scheme: 'dark' },
]

// Sent to the page as source text, so it must not use anything declared outside its own body. `screenWidth` is passed in because a phone-emulated page widens
// window.innerWidth to fit overflowing content.
function findFaults(screenWidth) {
  const htmlSnippet = (element) => element.outerHTML.slice(0, 90)
  // Button-like inputs are named by their value, so they need no label.
  const fieldSelector = 'input:not([type=hidden], [type=submit], [type=reset], [type=button], [type=image]), select, textarea'
  const fields = [...document.querySelectorAll(fieldSelector)]
  const buttonsAndLinks = [...document.querySelectorAll('button, a[href]')]
  const hasName = (element) =>
    (element.innerText ?? element.textContent).trim() || element.getAttribute('aria-label') ||
    element.getAttribute('aria-labelledby') || element.getAttribute('title') ||
    element.querySelector('img[alt]:not([alt=""]), svg title, [aria-label]')
  // 24px is the WCAG 2.2 minimum target size; links inside a line of text are exempt.
  const isTiny = (element) => {
    const box = element.getBoundingClientRect()
    // A box of a pixel or less is hidden from sight on purpose, like a skip link before it gets focus.
    return box.width > 1 && box.height > 1 && (box.width < 24 || box.height < 24) && getComputedStyle(element).display !== 'inline'
  }
  const toRgba = (cssColor) => {
    const parts = cssColor.match(/^rgba?\(([^)]+)\)$/)?.[1].split(/[ ,/]+/).map(Number)
    return parts && { channels: parts.slice(0, 3), alpha: parts[3] ?? 1 }
  }
  // Relative luminance and the 4.5:1 and 3:1 limits below are WCAG's contrast definitions.
  const luminance = (channels) => {
    const [red, green, blue] = channels.map((value) =>
      value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  // The colour behind an element, or null when it can't be known (gradient, image, translucency, other colour spaces).
  const backgroundBehind = (element) => {
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.backgroundImage !== 'none') return null
      const color = toRgba(style.backgroundColor)
      if (!color || (color.alpha > 0 && color.alpha < 1)) return null
      if (color.alpha === 1) return color.channels
    }
    // Nothing paints a background. A page that allows dark gets the browser's own dark canvas, whose colour is unknown here.
    const declaredSchemes = getComputedStyle(document.documentElement).colorScheme + ' ' +
      (document.querySelector('meta[name=color-scheme]')?.content ?? '')
    const usesDarkCanvas = matchMedia('(prefers-color-scheme: dark)').matches && declaredSchemes.includes('dark')
    if (usesDarkCanvas) return null
    return [255, 255, 255]
  }
  const lowContrast = [...document.body.querySelectorAll('*')].flatMap((element) => {
    const hasOwnText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
    if (!hasOwnText || !element.checkVisibility()) return []
    const style = getComputedStyle(element)
    const text = toRgba(style.color)
    const background = backgroundBehind(element)
    if (!text || text.alpha < 1 || !background) return []
    const [lowerLuminance, higherLuminance] = [luminance(text.channels), luminance(background)].sort((a, b) => a - b)
    const ratio = (higherLuminance + 0.05) / (lowerLuminance + 0.05)
    const size = parseFloat(style.fontSize)
    const isLargeText = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
    return ratio < (isLargeText ? 3 : 4.5) ? [`${ratio.toFixed(2)}:1 ${htmlSnippet(element)}`] : []
  })
  return {
    lowContrastText: lowContrast,
    brokenImages: [...document.images].filter((image) => image.complete && !image.naturalWidth).map(htmlSnippet),
    pageLanguageMissing: !document.documentElement.lang,
    viewportTagMissing: !document.querySelector('meta[name=viewport]'),
    pixelsWiderThanScreen: Math.max(0, document.documentElement.scrollWidth - screenWidth),
    fieldsWithoutLabel: fields
      .filter((field) => !field.labels?.length && !field.getAttribute('aria-label') && !field.getAttribute('aria-labelledby'))
      .map(htmlSnippet),
    buttonsOrLinksWithoutName: buttonsAndLinks.filter((element) => !hasName(element)).map(htmlSnippet),
    imagesWithoutAlt: [...document.querySelectorAll('img:not([alt])')].map(htmlSnippet),
    targetsUnder24px: buttonsAndLinks.filter(isTiny).map(htmlSnippet),
  }
}

// Lists each fault once with the views it appears in, so the printed report doesn't repeat itself.
// A check returns a list, a boolean or a pixel count; an empty list, false and 0 mean no fault.
function summarize({ views, scriptErrors, darkThemeChangesNothing }) {
  const viewsByLine = {}
  for (const [viewName, faultsInView] of Object.entries(views)) {
    for (const [category, found] of Object.entries(faultsInView)) {
      for (const item of [found].flat().filter(Boolean)) {
        const line = `${category}: ${item}`
        viewsByLine[line] ??= new Set()
        viewsByLine[line].add(viewName)
      }
    }
  }
  const faults = Object.entries(viewsByLine).map(([line, viewNames]) =>
    `${line} [${viewNames.size === VIEWS.length ? 'all views' : [...viewNames].join(', ')}]`)
  return { faults, scriptErrors, darkThemeChangesNothing }
}

function waitForEndpoint() {
  return new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('Chrome did not start within 20s')), 20_000)
    chromeExited.then(() => { clearTimeout(timer); fail(new Error(`Chrome exited before it was ready: ${chromePath}`)) })
    chrome.stderr.on('data', (chunk) => {
      const match = String(chunk).match(/DevTools listening on (ws:\S+)/)
      if (match) { clearTimeout(timer); done(match[1]) }
    })
  })
}

// A minimal client for the Chrome DevTools protocol.
async function connect(endpoint) {
  const socket = new WebSocket(endpoint)
  await new Promise((done, fail) => {
    socket.onopen = done
    socket.onerror = (event) => fail(new Error(`Could not connect to Chrome at ${endpoint}`, { cause: event }))
  })

  const replyHandlers = new Map()
  const scriptErrors = new Set()
  let lastMessageId = 0
  let onPageLoad = () => {}

  const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
    lastMessageId += 1
    const messageId = lastMessageId
    const timer = setTimeout(() => fail(new Error(`${method}: Chrome did not answer within ${REPLY_TIMEOUT_MS / 1000}s`)), REPLY_TIMEOUT_MS)
    replyHandlers.set(messageId, ({ result, error }) => {
      clearTimeout(timer)
      replyHandlers.delete(messageId)
      if (error) fail(new Error(`${method}: ${error.message}`))
      else done(result)
    })
    socket.send(JSON.stringify({ id: messageId, method, params, sessionId }))
  })

  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (message.method === 'Page.loadEventFired') onPageLoad()
    if (message.method === 'Runtime.exceptionThrown') {
      const { exception, text } = message.params.exceptionDetails
      scriptErrors.add(String(exception?.description ?? exception?.value ?? text).split('\n')[0])
    }
    // An open alert or confirm stops the page, so refuse it.
    if (message.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: false }, message.sessionId).catch(() => {})
    replyHandlers.get(message.id)?.(message)
  }
  socket.onclose = () => {
    for (const handleReply of replyHandlers.values()) handleReply({ error: { message: 'Chrome closed the connection' } })
  }

  // Resolves when the page loads, or after 15s so that whatever has rendered is still captured.
  const nextPageLoad = () => new Promise((done) => {
    const timer = setTimeout(done, 15_000)
    onPageLoad = () => { clearTimeout(timer); done() }
  })

  return { send, nextPageLoad, scriptErrors, close: () => socket.close() }
}

async function captureView(view, sendToPage, nextPageLoad) {
  await sendToPage('Emulation.setDeviceMetricsOverride', { width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.isMobile })
  await sendToPage('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: view.scheme }] })
  // Leaving the page first makes a URL that differs only by its fragment load afresh.
  const left = nextPageLoad()
  await sendToPage('Page.navigate', { url: 'about:blank' })
  await left
  const loaded = nextPageLoad()
  const navigation = await sendToPage('Page.navigate', { url })
  if (navigation.errorText) throw new Error(`Could not open ${url}: ${navigation.errorText}`)
  await loaded
  await new Promise((done) => setTimeout(done, 800)) // let fonts and entrance motion settle
  const firstScreen = await sendToPage('Page.captureScreenshot', {})
  writeFileSync(join(outputFolder, `${view.name}-first-screen.png`), Buffer.from(firstScreen.data, 'base64'))
  const fullPage = await sendToPage('Page.captureScreenshot', { captureBeyondViewport: true })
  writeFileSync(join(outputFolder, `${view.name}.png`), Buffer.from(fullPage.data, 'base64'))
  // An isolated world, so a page that redefines browser functions can't change what is found.
  const { frameTree } = await sendToPage('Page.getFrameTree', {})
  const { executionContextId } = await sendToPage('Page.createIsolatedWorld', { frameId: frameTree.frame.id })
  const { result, exceptionDetails } = await sendToPage('Runtime.evaluate',
    { expression: `(${findFaults})(${view.width})`, contextId: executionContextId, returnByValue: true })
  if (exceptionDetails) throw new Error(`Checking ${view.name} failed: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`)
  return { faults: result.value, fullPageImage: fullPage.data }
}

const [target, outputFolder] = process.argv.slice(2)
if (!target || !outputFolder) throw new Error('Usage: node shoot.mjs <url or .html file> <output folder>')
const url = existsSync(target) ? pathToFileURL(resolve(target)).href : target
const chromePath = CHROME_PATHS.find((path) => path && existsSync(path))
if (!chromePath) throw new Error('Chrome not found. Set CHROME_PATH.')
mkdirSync(outputFolder, { recursive: true })

const profileFolder = mkdtempSync(join(tmpdir(), 'shoot-'))
// Chrome loads arbitrary pages, so it gets none of the caller's environment beyond what it needs to run.
const chromeEnvironment = { PATH: process.env.PATH, LANG: process.env.LANG, TMPDIR: tmpdir(), HOME: profileFolder }
const chromeArguments = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profileFolder}`,
  '--no-first-run', '--use-mock-keychain', '--disable-breakpad', 'about:blank']
// detached gives Chrome its own process group, so its helper processes can be ended together.
const chrome = spawn(chromePath, chromeArguments, { env: chromeEnvironment, detached: true })
const chromeExited = new Promise((done) => { chrome.once('exit', done); chrome.once('error', done) })

async function removeChrome() {
  chrome.kill()
  await chromeExited
  // Helpers can outlive the main process and write into the profile after it is deleted.
  try {
    process.kill(-chrome.pid, 'SIGKILL')
  } catch {
    // Nothing is left in the group, or Chrome never started.
  }
  await new Promise((done) => setTimeout(done, 200))
  rmSync(profileFolder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.once(signal, () => removeChrome().finally(() => process.exit(1)))
}

try {
  const browser = await connect(await waitForEndpoint())
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const sendToPage = (method, params) => browser.send(method, params, sessionId)
  await sendToPage('Page.enable')
  await sendToPage('Runtime.enable')

  const views = {}
  const fullPageImages = {}
  for (const view of VIEWS) {
    const { faults, fullPageImage } = await captureView(view, sendToPage, browser.nextPageLoad)
    views[view.name] = faults
    fullPageImages[view.name] = fullPageImage
  }
  const report = {
    views,
    scriptErrors: [...browser.scriptErrors],
    // Judged at phone width only: identical pixels mean the page ignores the colour scheme.
    darkThemeChangesNothing: fullPageImages[PHONE_LIGHT.name] === fullPageImages[PHONE_DARK.name],
  }
  writeFileSync(join(outputFolder, 'faults.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(summarize(report), null, 2))
  browser.close()
} finally {
  await removeChrome()
}
