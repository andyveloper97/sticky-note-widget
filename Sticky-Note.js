// Powered by andyveloper
// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: yellow; icon-glyph: sticky-note;
//
// STICKY NOTE | iPhone Home Screen memo widget for Scriptable.
// SETUP: Import this file in Scriptable, then add a Scriptable widget and select this script.
// USE: Tap the widget to edit; palette = theme/opacity, bin = clear, disk = Save.
// EXIT: Tap the system X, or swipe down outside the paper (best effort).
// PARAMETER: blank, 40, yellow,40, white,60, dark,20 (original shared memo).
// MULTI-NOTE: personal, work, travel, or work,dark,50 (initial appearance).
// Use a different ID for each independent memo; same ID shares the saved note and appearance.
// Titles: use your note name in Parameter (e.g. Daily Life or 東京旅行); blank/legacy settings show Memo.
// Named notes: 1–48 characters, case-insensitive for storage; commas separate optional settings.
// For reserved IDs such as yellow or 50, use note:yellow or note:50. Blank/default = original memo.
// TRANSPARENCY: 0 = opaque; 100 = transparent; blank starts at 40 until customized.
// SUPPORT: Transparency requires Scriptable 1.8+ and iOS 27.2+; older versions show opaque paper.
// DATA: Local Scriptable Keychain; named memos have separate records. Original memo stays intact.
//


// Storage identifiers: do not rename, or existing notes/settings may become inaccessible.
const NOTE_KEY = "tw.sticky-note.home-widget.v1"
const THEME_KEY = "tw.sticky-note.widget-theme.v1"
const MEMO_STATE_KEY = "tw.sticky-note.memo-state.v1"
const NAMED_MEMO_PREFIX = MEMO_STATE_KEY + ".note."

// Encode names so spaces and Unicode cannot interfere with the storage key.
// Existing ASCII note IDs keep exactly the same Keychain key.
function validNoteId(noteId) {
  if (typeof noteId !== "string" || !noteId || noteId === "default" ||
      Array.from(noteId).length > 48 || /[\u0000-\u001f\u007f-\u009f,，]/.test(noteId)) return false
  try { encodeURIComponent(noteId); return true } catch (error) { return false }
}

function memoStorageKey(noteId = null) {
  if (noteId === null) return MEMO_STATE_KEY
  if (!validNoteId(noteId)) throw new Error("Invalid note ID")
  return NAMED_MEMO_PREFIX + encodeURIComponent(noteId)
}
// Available themes. Adding one also requires updating the menu and makeWidget() styles.
const THEMES = ["yellow", "white", "dark"]
// EDIT: Default transparency percentage when no value has been saved (0-100).
const DEFAULT_TRANSPARENCY = 40
// Maximum editable characters; separate from visible widget row limits.
const MAX_LENGTH = 4000
// Internal editor URL routes. Keep paired WebView handlers in sync.
const SAVE_ALL_URL = "memo-editor://save-all?data="
const THEME_URL = "memo-editor://theme"
const CLOSE_URL = "memo-editor://close"
const DISMISS_PARAM = "memoDismiss"

function normalizeTheme(value) {
  const theme = String(value ?? "").trim().toLowerCase()
  if (theme === "teal") return "white"
  return THEMES.includes(theme) ? theme : null
}

// Reads current Keychain data, with compatibility for older stored themes.
function readMemo(noteId = null) {
  const storageKey = memoStorageKey(noteId)
  if (Keychain.contains(storageKey)) {
    const state = JSON.parse(Keychain.get(storageKey))
    if (typeof state?.text !== "string" || !state.themes || typeof state.themes !== "object") {
      throw new Error("Invalid memo state")
    }
    return state
  }

  // A new named memo never inherits the original memo's text or appearance.
  if (noteId !== null) return { text: "", themes: {} }
  const text = Keychain.contains(NOTE_KEY) ? Keychain.get(NOTE_KEY) : ""
  const themes = {}
  for (const parameter of [null, ...THEMES]) {
    const key = parameter ? THEME_KEY + "." + parameter : THEME_KEY
    try {
      const theme = Keychain.contains(key) ? normalizeTheme(Keychain.get(key)) : null
      if (theme) themes[parameter || "default"] = theme
    } catch (error) {
    }
  }
  return { text, themes }
}

// Saved theme wins; otherwise use the named Parameter or the White fallback.
function selectedTheme(state, parameter, noteId = null) {
  const slot = noteId !== null ? "default" : parameter || "default"
  return normalizeTheme(state.themes[slot]) || parameter || "white"
}

function savedTransparency(state, parameter) {
  const opacity = state.opacities?.[parameter || "default"]
  return typeof opacity === "number" && Number.isFinite(opacity) && opacity >= 0 && opacity <= 100
    ? opacity : DEFAULT_TRANSPARENCY
}

function isTransparencyNumber(raw) {
  const normalized = String(raw ?? "").trim()
    .replace(/[０-９]/g, digit => String(digit.charCodeAt(0) - 0xFF10))
    .replace(/％/g, "%")
    .replace(/%$/, "").trim()
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)
}

function transparencyFromParameter(value) {
  const raw = String(value ?? "").trim()
    .replace(/[０-９]/g, digit => String(digit.charCodeAt(0) - 0xFF10))
    .replace(/％/g, "%")
    .replace(/%$/, "").trim()
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return DEFAULT_TRANSPARENCY
  const valueAsNumber = Number(raw)
  return Number.isFinite(valueAsNumber)
    ? Math.max(0, Math.min(100, valueAsNumber)) : DEFAULT_TRANSPARENCY
}

function parseLegacyWidgetParameter(value) {
  const raw = String(value ?? "").trim().replace(/，/g, ",")
  const parts = raw.split(",").map(part => part.trim())
  if (parts.length === 2 && normalizeTheme(parts[0])) {
    return { theme: normalizeTheme(parts[0]), transparency: transparencyFromParameter(parts[1]),
      explicitTransparency: isTransparencyNumber(parts[1]) }
  }
  if (parts.length === 1) {
    const theme = normalizeTheme(raw)
    return { theme, transparency: theme ? DEFAULT_TRANSPARENCY : transparencyFromParameter(raw),
      explicitTransparency: !theme && isTransparencyNumber(raw) }
  }
  return { theme: null, transparency: DEFAULT_TRANSPARENCY, explicitTransparency: false }
}

// Preserve legacy theme/number syntax. Named memos use a single appearance record per ID.
function parseWidgetParameter(value) {
  const raw = String(value ?? "").trim().replace(/，/g, ",")
  const parts = raw.split(",").map(part => part.trim())
  const first = parts[0]
  const explicitID = /^note:/i.test(first)
  if (!explicitID && (first === "" && parts.length === 1 || first.toLowerCase() === "default" && parts.length === 1 ||
      normalizeTheme(first) && parts.length <= 2 || isTransparencyNumber(first) && parts.length === 1)) {
    return { ...parseLegacyWidgetParameter(raw), noteId: null, title: "Memo" }
  }
  if (!explicitID && (normalizeTheme(first) || isTransparencyNumber(first))) {
    throw new Error("Use note: before a reserved note ID, e.g. note:yellow.")
  }
  const title = (explicitID ? first.slice(5) : first).trim()
  const noteId = title.toLowerCase().normalize("NFC")
  if (!validNoteId(noteId) || Array.from(title).length > 48 || parts.length > 3) {
    throw new Error("Use a note ID such as personal or work,dark,50.")
  }
  let theme = null
  let transparency = DEFAULT_TRANSPARENCY
  let explicitTransparency = false
  if (parts.length === 2) {
    theme = normalizeTheme(parts[1])
    if (!theme) {
      if (!isTransparencyNumber(parts[1])) throw new Error("Use a note ID, theme or transparency from 0 to 100.")
      transparency = transparencyFromParameter(parts[1])
      explicitTransparency = true
    }
  } else if (parts.length === 3) {
    theme = normalizeTheme(parts[1])
    if (!theme || !isTransparencyNumber(parts[2])) throw new Error("Use note ID,theme,transparency — e.g. work,dark,50.")
    transparency = transparencyFromParameter(parts[2])
    explicitTransparency = true
  }
  return { noteId, title, theme, transparency, explicitTransparency }
}

// Opacity for a numeric Parameter may be overridden through Appearance and saved per Parameter.
function resolvedTransparency(state, rawParameter, settings) {
  if (settings.noteId != null) {
    const saved = state.opacities?.default
    return typeof saved === "number" && Number.isFinite(saved) && saved >= 0 && saved <= 100
      ? saved : settings.transparency
  }
  const key = String(rawParameter ?? "").trim()
  if (settings.explicitTransparency) {
    const saved = state.parameterOpacities?.[key]
    return typeof saved === "number" && Number.isFinite(saved) && saved >= 0 && saved <= 100
      ? saved : settings.transparency
  }
  return savedTransparency(state, settings.theme)
}

// Native transparent background is version-gated; unsupported devices use opaque paper.
function enableTransparentBackground(widget) {
  let version
  try {
    version = String(Device.systemVersion()).split(".").map(Number)
  } catch (error) {
    return "Couldn’t check iOS.\nRequires iOS 27.2+ and Scriptable 1.8+."
  }
  const major = version[0]
  const minor = version.length > 1 ? version[1] : 0
  if (!Number.isFinite(major) || !Number.isFinite(minor) ||
      !(major > 27 || (major === 27 && minor >= 2))) {
    return "Requires iOS / iPadOS 27.2+\nand Scriptable 1.8+."
  }
  try {
    const initial = widget.backgroundStyle
    if (initial !== "default" && initial !== "transparent") {
      return "Update Scriptable to 1.8+\nto use transparent backgrounds."
    }
    widget.backgroundStyle = "transparent"
    if (widget.backgroundStyle !== "transparent") {
      return "Transparency wasn’t accepted.\nCheck Scriptable and iOS updates."
    }
  } catch (error) {
    return "Couldn’t enable transparency.\nCheck Scriptable and iOS updates."
  }
  return null
}

// HOME SCREEN WIDGET: appearance, padding, text and row limits are defined here.
function makeWidget(state, family, readFailed = false, parameter = null, transparency = DEFAULT_TRANSPARENCY, explicitTransparency = false, rawParameter = "", noteId = null) {
  const widget = new ListWidget()
  const text = state.text
  const theme = selectedTheme(state, parameter, noteId)
  const yellow = theme === "yellow"
  const dark = theme === "dark"
  const small = family !== "medium" && family !== "large" && family !== "extraLarge"
  const tall = family === "large" || family === "extraLarge"
  // EDIT: Text colours for Yellow / Dark / White.
  const ink = new Color(yellow ? "#302615" : dark ? "#FFF0D3" : "#204B4A")
  // EDIT: Left/right padding (Small versus other widget sizes).
  const horizontalPadding = small ? 10 : 14
  const scriptURL = URLScheme.forRunningScript()
  const separator = scriptURL.includes("?") ? "&" : "?"
  const editorQuery = []
  if (parameter) editorQuery.push("widgetTheme=" + encodeURIComponent(parameter))
  if (rawParameter) editorQuery.push("widgetParameter=" + encodeURIComponent(rawParameter))
  if (explicitTransparency) editorQuery.push("widgetOpacityOverride=" + encodeURIComponent(String(transparency)))
  widget.url = editorQuery.length ? scriptURL + separator + editorQuery.join("&") : scriptURL
  // EDIT: Requested refresh interval (minutes); iOS determines actual refresh timing.
  widget.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000)

  let surface = widget
  const issue = enableTransparentBackground(widget)
  if (!issue) {
    widget.setPadding(0, 0, 0, 0)
    surface = widget.addStack()
    surface.layoutVertically()
  }
  surface.setPadding(12, horizontalPadding, 12, horizontalPadding)
  // Paper alpha only; text and icons remain fully opaque.
  const paperOpacity = issue ? 1 : 1 - transparency / 100
  if (yellow || dark) {
    const paper = new LinearGradient()
    // EDIT: Two gradient colours for Yellow, then two for Dark.
    paper.colors = yellow ? [new Color("#FFF5C9", paperOpacity), new Color("#F6DC86", paperOpacity)]
      : [new Color("#353331", paperOpacity), new Color("#242220", paperOpacity)]
    paper.locations = [0, 1]
    paper.startPoint = new Point(0, 0)
    paper.endPoint = new Point(1, 1)
    surface.backgroundGradient = paper
  } else {
    surface.backgroundColor = new Color("#F7F2E8", paperOpacity)
  }

  const top = surface.addStack()
  top.centerAlignContent()
  const header = top.addText(noteId === null ? "Memo" : parseWidgetParameter(rawParameter).title)
  header.font = Font.semiboldSystemFont(small ? 13 : 15)
  header.textColor = yellow ? new Color("#59441F") : ink
  header.textOpacity = 1
  header.minimumScaleFactor = 1
  header.lineLimit = 1
  top.addSpacer()
  if (dark) {
    const tack = top.addStack()
    tack.size = new Size(14, 14)
    tack.cornerRadius = 7
    const brass = new LinearGradient()
    brass.colors = [new Color("#F4DEA1"), new Color("#BC9250"), new Color("#795628")]
    brass.locations = [0, 0.55, 1]
    brass.startPoint = new Point(0, 0)
    brass.endPoint = new Point(1, 1)
    tack.backgroundGradient = brass
  } else {
    const pinSymbol = SFSymbol.named(yellow ? "pin.fill" : "pin")
    if (pinSymbol) {
      const pin = top.addImage(pinSymbol.image)
      pin.tintColor = yellow ? new Color("#A4382A") : ink
      const pinSize = small ? 16 : 19
      pin.imageSize = new Size(pinSize, pinSize)
    }
  }

  const lines = readFailed ? ["Couldn’t load memo"] : text.split(/\r\n?|\n/).filter(line => line.trim())
  if (lines.length) {
    surface.addSpacer(7)
    let column
    if (theme === "white") {
      const content = surface.addStack()
      content.topAlignContent()
      const rule = content.addStack()
      rule.size = new Size(1.5, tall ? 68 : 54)
      rule.backgroundColor = ink
      rule.cornerRadius = 0.75
      content.addSpacer(small ? 4 : 8)
      column = content.addStack()
    } else {
      column = surface.addStack()
    }
    column.layoutVertically()
    column.spacing = small ? 2 : 3
    // EDIT: Max visible rows (Large/Extra Large vs Small/Medium).
    const rowLimit = tall ? 12 : 5
    const visibleCount = lines.length > rowLimit ? rowLimit - 1 : lines.length
    // EDIT: Widget note text size (Small vs other sizes).
    const font = Font.systemFont(small ? 14 : 16)
    for (const line of lines.slice(0, visibleCount)) {
      const row = column.addText(line)
      row.font = font
      row.textColor = ink
      row.textOpacity = 1
      row.lineLimit = 1
      row.minimumScaleFactor = 1
    }
    if (visibleCount < lines.length) {
      const more = column.addText("+" + (lines.length - visibleCount) + " more")
      more.font = Font.systemFont(small ? 11 : 13)
      more.textColor = ink
      more.textOpacity = 1
      more.minimumScaleFactor = 1
      more.lineLimit = 1
    }
  } else {
    surface.addSpacer()
    const empty = surface.addText("Tap to write your first note")
    empty.font = Font.mediumSystemFont(small ? 12 : 14)
    empty.textColor = ink
    empty.textOpacity = 0.85
    empty.lineLimit = 2
    empty.minimumScaleFactor = 1
    empty.centerAlignText()
  }
  surface.addSpacer()
  return widget
}

async function showMessage(title, message) {
  const alert = new Alert()
  alert.title = title
  alert.message = message
  alert.addAction("OK")
  await alert.presentAlert()
}

// IN-APP EDITOR: HTML/CSS handles the paper, keyboard-safe sizing and Appearance sheet.
function editorHTML(text, appearance) {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const initial = JSON.stringify(appearance).replace(/</g, "\\u003c")
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Memo</title>
<style>
  :root { color-scheme: light; font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif; background: #FFF8E6; color: #302615; }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; }
  main { position: fixed; inset-inline: 0; top: var(--visible-top, 0px); height: var(--visible-height, 100vh); max-width: 42rem; margin: 0 auto; padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; align-items: stretch; gap: 10px; overflow-y: auto; overscroll-behavior: contain; }
  header { display: flex; flex: 0 0 auto; align-items: center; min-height: 42px; }
  h1 { font-size: 21px; margin: 0; letter-spacing: -.4px; }
  button { -webkit-appearance: none; appearance: none; border: 0; border-radius: 11px; min-height: 42px; padding: 0 10px; font: 500 14px -apple-system, system-ui, sans-serif; color: #624a24; background: transparent; cursor: pointer; }
  /* Bottom icon toolbar: keep it in normal flow, below the writing area. */
  .bottom-actions { position: relative; bottom: auto; z-index: 2; flex: 0 0 auto; margin-top: 8px; display: flex; justify-content: center; gap: 16px; padding: 8px 0 6px; background: linear-gradient(180deg,rgba(255,248,230,0),#FFF8E6 32%); }
  .tool-button { display: flex; align-items: center; justify-content: center; width: 58px; height: 58px; min-height: 58px; padding: 0; border: 1px solid #E5D9C3; border-radius: 18px; background: #F2E8D5; color: #6A573D; box-shadow: 0 3px 10px rgba(87,68,36,.06); -webkit-tap-highlight-color: transparent; }
  .tool-button svg { display: block; width: 27px; height: 27px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
  #save.tool-button { background: #59441F; border-color: #59441F; color: #FFF8E6; box-shadow: 0 4px 12px rgba(74,53,26,.18); }
  .tool-button:focus-visible { outline: 2px solid #97733B; outline-offset: 3px; }
  #clear.tool-button { background: #F7F0E2; border-color: #E3D5C0; color: #796446; box-shadow: 0 2px 7px rgba(87,68,36,.035); }
  #clear.tool-button svg { width: 25px; height: 25px; stroke-width: 1.65; }
  #clear.tool-button:disabled { opacity: 1; color: #C1B19A; background: #F5F0E6; border-color: #EAE1D3; box-shadow: none; }
  button:disabled { opacity: .43; }
  /* EDIT: Ruling step must match textarea font-size x line-height (17 x 1.62 = 27.54px). */
  .note-card { --ruling-step: 27.54px; --ruling-top: 22px; --ruling-scroll: 0px; position: relative; flex: 0 0 auto; width: 100%; border: 1px solid #D8BE62; border-radius: 18px; background: linear-gradient(180deg, rgba(255,245,201,.96), rgba(252,237,178,.94)); box-shadow: 0 8px 22px rgba(129, 102, 40, .10); overflow: hidden; }
  .note-card::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(circle at 18% 14%, rgba(255,255,255,.40), transparent 26%), radial-gradient(circle at 82% 22%, rgba(255,255,255,.18), transparent 24%), linear-gradient(180deg, rgba(255,255,255,.22), rgba(255,255,255,0)); }
  .note-card::after { content: ""; position: absolute; top: calc(var(--ruling-top) - var(--ruling-scroll)); left: 0; right: 0; bottom: 0; pointer-events: none; background: repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--ruling-step) - 1px), rgba(157,125,39,.11) calc(var(--ruling-step) - 1px), rgba(157,125,39,.11) var(--ruling-step)); opacity: .65; }
  /* EDIT: Writing font-size/line-height; preserve alignment with the ruling above. */
  textarea { position: relative; z-index: 1; display: block; width: 100%; min-height: 0; max-height: none; padding: 22px 18px 26px; border: 0; border-radius: 18px; background: transparent; color: inherit; font: 17px/1.62 -apple-system, system-ui, sans-serif; letter-spacing: -.2px; resize: none; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; box-shadow: none; white-space: pre-wrap; word-break: break-word; }
  textarea:focus { outline: none; }
  #status { flex: 0 0 auto; align-self: flex-start; width: max-content; max-width: calc(100% - 10px); margin: 3px 0 1px 5px; padding: 5px 10px; border-radius: 999px; background: rgba(239,228,202,.58); color: #78603D; font: 500 11px/1.5 -apple-system, system-ui, sans-serif; letter-spacing: .01em; }
  #status[data-kind="saved"] { color: #67522E; background: #F1E6CA; }
  #status[data-kind="error"] { color: #9F513D; background: #FAE8DE; }
  #status:empty { display: none; }
  .overlay[hidden], .notice[hidden] { display: none !important; }
  .overlay { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; padding: max(16px, env(safe-area-inset-top)) 14px max(16px, env(safe-area-inset-bottom)); background: rgba(33, 28, 21, .43); -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px); }
  .sheet { width: min(100%, 390px); max-height: 100%; overflow-y: auto; overscroll-behavior: contain; border-radius: 24px; padding: 21px 19px 18px; background: #FFFBF3; box-shadow: 0 22px 48px rgba(35,26,11,.22); }
  .sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .sheet h2 { font-size: 22px; font-weight: 700; letter-spacing: -.6px; margin: 0; }
  .close { min-height: 36px; min-width: 36px; padding: 0; font-size: 22px; color: #77664B; }
  .section-label { display: block; font-weight: 650; font-size: 14px; letter-spacing: -.1px; margin: 22px 0 10px; color: #59452A; }
  .themes { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 9px; }
  .themes button { height: 94px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9px; padding: 8px 5px; border: 1.5px solid #E7DECE; border-radius: 14px; background: #FCF8EF; font-size: 13px; font-weight: 600; }
  .themes button[aria-pressed="true"] { border: 2px solid #644D2D; background: #F6E9CF; }
  .theme-paper { position: relative; display: block; width: 35px; height: 39px; border-radius: 8px 8px 4px 8px; box-shadow: 0 3px 8px rgba(39,29,13,.14); }
  .theme-paper::after { content: ""; position: absolute; right: 0; bottom: 0; width: 10px; height: 10px; border-radius: 4px 0 3px 0; background: rgba(255,255,255,.45); box-shadow: -1px -1px 2px rgba(0,0,0,.07); }
  [data-theme="yellow"] .theme-paper { background: linear-gradient(135deg,#FFF4BE,#EED18A); }
  [data-theme="white"] .theme-paper { background: #F7F2E8; }
  [data-theme="dark"] .theme-paper { background: linear-gradient(135deg,#45413C,#242220); }
  .range-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 24px; font-weight: 650; font-size: 14px; }
  #opacityText { min-width: 56px; padding: 5px 9px; text-align: center; border-radius: 18px; background: #F2EADC; font-size: 14px; }
  #opacity { display: block; width: 100%; margin: 15px 0 5px; accent-color: #806847; }
  .range-labels { display: flex; justify-content: space-between; font-size: 11px; color: #83745C; }
  .notice { margin: 9px 0 -3px; color: #78613C; font-size: 11px; text-align: center; }
  .sample-wrap { margin-top: 21px; padding: 13px; border-radius: 16px; background: linear-gradient(135deg,#B7C4D1,#D7C6B6 54%,#A9C3BA); }
  #sample { min-height: 112px; border-radius: 13px; padding: 13px 14px; }
  .sample-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 15px; font-weight: 700; }
  #sample-text { margin-top: 11px; font-size: 13px; line-height: 1.48; white-space: pre-line; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
  .sheet-actions { display: flex; gap: 11px; margin-top: 22px; }
  .sheet-actions button { flex: 1; height: 45px; background: #EEE6D5; font-weight: 600; }
  .sheet-actions #apply { color: #fffaf0; background: #59441f; font-weight: 700; }
  @media (max-height: 650px) { .sheet { padding-top: 14px; padding-bottom: 14px; } .section-label { margin-top: 12px; } .themes button { height: 70px; gap: 4px; } .theme-paper { width: 25px; height: 28px; } .range-head { margin-top: 15px; } .sample-wrap { margin-top: 10px; } .sheet-actions { margin-top: 12px; } }
</style>
</head>
<body>
<main>
  <header><h1>Memo</h1></header>
  <div class="note-card">
    <textarea id="memo" aria-label="Memo" placeholder="Write your note here…" maxlength="${MAX_LENGTH}" autocapitalize="off" autocorrect="off" spellcheck="false" wrap="soft" autofocus>
${escaped}</textarea>
  </div>
  <p id="status" role="status"></p>
  <nav class="bottom-actions" aria-label="Memo actions">
    <button id="appearance" class="tool-button" type="button" aria-label="Appearance" title="Appearance">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0 0 20h1.5a2.5 2.5 0 0 0 2.1-3.85 2.5 2.5 0 0 1 2.1-3.85H19a3 3 0 0 0 3-3A9 9 0 0 0 12 2Z"/><circle cx="7.4" cy="12.8" r="1"/><circle cx="9.4" cy="7.5" r="1"/><circle cx="15" cy="6.9" r="1"/><circle cx="17.8" cy="11" r="1"/></svg>
    </button>
    <button id="clear" class="tool-button" type="button" aria-label="Clear memo" title="Clear memo">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16"/><path d="M9 6.5V4.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 4.5v2"/><path d="m6.3 6.5.8 12a2 2 0 0 0 2 1.9h5.8a2 2 0 0 0 2-1.9l.8-12"/><path d="M10 10v6.5M14 10v6.5"/></svg>
    </button>
    <button id="save" class="tool-button" type="button" aria-label="Save memo and appearance" title="Save memo and appearance">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M7 3v5h8V3"/><path d="M7 21v-8h10v8"/></svg>
    </button>
  </nav>
</main>
<div id="overlay" class="overlay" hidden>
  <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="appearanceTitle">
    <div class="sheet-head"><h2 id="appearanceTitle">Appearance</h2><button type="button" id="closeAppearance" class="close" aria-label="Close appearance settings">×</button></div>
    <span class="section-label">Theme</span>
    <div class="themes" role="group" aria-label="Theme">
      <button type="button" data-theme="yellow"><span class="theme-paper" aria-hidden="true"></span>Yellow</button>
      <button type="button" data-theme="white"><span class="theme-paper" aria-hidden="true"></span>White</button>
      <button type="button" data-theme="dark"><span class="theme-paper" aria-hidden="true"></span>Dark</button>
    </div>
    <div class="range-head"><label for="opacity">Transparency</label><output id="opacityText" for="opacity">40%</output></div>
    <input id="opacity" type="range" min="0" max="100" step="1" aria-label="Background transparency percentage">
    <div class="range-labels"><span>Solid</span><span>Clear</span></div>
    <p id="parameterNotice" class="notice" role="status" hidden></p>
    <p id="appearanceStatus" class="notice" role="status" hidden></p>
    <div class="sample-wrap"><div id="sample"><div class="sample-top"><span id="sample-title">Memo</span><span id="sample-pin">●</span></div><div id="sample-text"></div></div></div>
    <div class="sheet-actions"><button type="button" id="cancelAppearance">Cancel</button><button type="button" id="apply">Done</button></div>
  </section>
</div>
<script>
  const initial = ${initial};
  const memo = document.getElementById("memo");
  const save = document.getElementById("save");
  const clear = document.getElementById("clear");
  const appearance = document.getElementById("appearance");
  const feedback = document.getElementById("status");
  const overlay = document.getElementById("overlay");
  const opacitySlider = document.getElementById("opacity");
  const opacityText = document.getElementById("opacityText");
  const notice = document.getElementById("parameterNotice");
  const appearanceStatus = document.getElementById("appearanceStatus");
  const applyButton = document.getElementById("apply");
  const sample = document.getElementById("sample");
  const sampleTitle = document.getElementById("sample-title");
  const samplePin = document.getElementById("sample-pin");
  const sampleText = document.getElementById("sample-text");
  const viewport = window.visualViewport;
  const root = document.documentElement;
  let layoutFrame = null;
  function syncPaperRuling() {
    memo.parentElement.style.setProperty("--ruling-scroll", memo.scrollTop + "px");
  }
  memo.addEventListener("scroll", syncPaperRuling, { passive: true });
  // Fit paper inside the visible area when the keyboard opens; long notes scroll within paper.
  function resizeMemo() {
    const visibleHeight = viewport && viewport.height > 0 ? viewport.height : window.innerHeight;
    const main = document.querySelector("main");
    const styles = getComputedStyle(main);
    const padding = (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0);
    const nav = document.querySelector(".bottom-actions");
    const navStyle = getComputedStyle(nav);
    const navSpace = nav.offsetHeight + (parseFloat(navStyle.marginTop) || 0);
    const statusSpace = feedback.textContent ? feedback.offsetHeight + 4 : 0;
    const headerSpace = document.querySelector("header").offsetHeight;
    const gap = parseFloat(styles.rowGap || styles.gap) || 10;
    const available = Math.max(90, Math.floor(visibleHeight - padding - headerSpace - navSpace - statusSpace - 3 * gap - 8));
    const maxHeight = Math.min(470, available);
    const minHeight = Math.min(280, maxHeight);
    memo.style.height = "auto";
    const contentHeight = memo.scrollHeight;
    const next = Math.max(minHeight, Math.min(contentHeight, maxHeight));
    memo.style.height = next + "px";
    memo.style.overflowY = contentHeight > next + 2 ? "auto" : "hidden";
    memo.style.scrollPaddingBottom = "26px";
    if (document.activeElement === memo && memo.selectionStart === memo.value.length &&
        memo.selectionEnd === memo.value.length) {
      memo.scrollTop = memo.scrollHeight;
    }
    syncPaperRuling();
  }
  function fitEditor() {
    layoutFrame = null;
    const top = viewport ? Math.max(0, viewport.offsetTop) : 0;
    const height = viewport && viewport.height > 0 ? viewport.height : window.innerHeight;
    root.style.setProperty("--visible-top", top + "px");
    root.style.setProperty("--visible-height", Math.floor(height) + "px");
    resizeMemo();
  }
  function queueEditorLayout() {
    if (layoutFrame === null) layoutFrame = window.requestAnimationFrame(fitEditor);
  }
  if (viewport) {
    viewport.addEventListener("resize", queueEditorLayout);
    viewport.addEventListener("scroll", queueEditorLayout);
  }
  window.addEventListener("resize", queueEditorLayout);
  memo.addEventListener("focus", queueEditorLayout);
  memo.addEventListener("blur", queueEditorLayout);
  fitEditor();
  resizeMemo();
  try {
    memo.focus({ preventScroll: true });
    const end = memo.value.length;
    memo.setSelectionRange(end, end);
  } catch (_) {}

  let saved = memo.value;
  let savedTheme = initial.theme;
  let savedOpacity = initial.opacity;
  let chosenTheme = savedTheme;
  let chosenOpacity = savedOpacity;
  let draftTheme = chosenTheme;
  let draftOpacity = chosenOpacity;
  let pending;
  let timeout;
  const locked = false; // Never disable slider for an explicit numeric Parameter.
  function requestNative(prefix, payload) {
    window.location.href = prefix + encodeURIComponent(JSON.stringify(payload));
  }
  const clamp = value => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  function changed() {
    return memo.value !== saved || chosenTheme !== savedTheme || chosenOpacity !== savedOpacity;
  }
  window.hasUnsavedChanges = function () { return changed() || pending !== undefined; };
  function updateButtons() {
    const busy = pending !== undefined;
    save.disabled = busy;
    clear.disabled = busy || memo.value === "";
    appearance.disabled = busy;
    applyButton.disabled = busy;
    document.getElementById("cancelAppearance").disabled = busy;
    document.getElementById("closeAppearance").disabled = busy;
    opacitySlider.disabled = busy;
    for (const option of document.querySelectorAll("[data-theme]")) option.disabled = busy;
  }
  function previewAppearance() {
    const paper = { yellow:["255,245,201","246,220,134"], white:["247,242,232","247,242,232"], dark:["53,51,49","36,34,32"] };
    const ink = draftTheme === "dark" ? "#FFF0D3" : draftTheme === "yellow" ? "#302615" : "#204B4A";
    const alpha = (100 - draftOpacity) / 100;
    const stops = paper[draftTheme];
    sample.style.background = "linear-gradient(135deg,rgba(" + stops[0] + "," + alpha + "),rgba(" + stops[1] + "," + alpha + "))";
    sample.style.color = ink;
    sampleTitle.style.color = draftTheme === "yellow" ? "#59441F" : ink;
    samplePin.textContent = draftTheme === "dark" ? "●" : draftTheme === "yellow" ? "⌖" : "⌁";
    samplePin.style.color = draftTheme === "yellow" ? "#A4382A" : ink;
    const shown = memo.value.split(/\\r\\n?|\\n/).filter(line => line.trim()).slice(0,3);
    sampleText.textContent = shown.length ? shown.join("\\n") : "Tap to write your first note";
    opacitySlider.value = String(draftOpacity);
    opacityText.textContent = draftOpacity + "%";
    for (const option of document.querySelectorAll("[data-theme]")) {
      option.setAttribute("aria-pressed", String(option.dataset.theme === draftTheme));
    }
  }
  function openAppearance() {
    memo.blur();
    draftTheme = chosenTheme;
    draftOpacity = chosenOpacity;
    appearanceStatus.hidden = true;
    appearanceStatus.textContent = "";
    opacitySlider.disabled = false;
    notice.hidden = true;
    previewAppearance();
    overlay.hidden = false;
    document.getElementById("closeAppearance").focus();
  }
  function closeAppearance() {
    if (pending !== undefined) return;
    overlay.hidden = true;
    appearance.focus();
  }
  function applyAppearance() {
    if (pending !== undefined) return;
    chosenTheme = draftTheme;
    chosenOpacity = draftOpacity;
    closeAppearance();
    feedback.dataset.kind = "";
    feedback.textContent = changed() ? "Unsaved changes" : "";
    updateButtons();
  }
  let exitGesture = null;
  let lastGestureExitAt = 0;
  // Exit gestures start outside the paper; never dismiss during text scrolling or Appearance.
  document.addEventListener("touchstart", function (event) {
    exitGesture = null;
    if (event.touches.length !== 1 || !overlay.hidden || pending !== undefined) return;
    const touch = event.touches[0];
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const onPaper = Boolean(target.closest(".note-card"));
    const fromLeftEdge = touch.clientX <= 26;
    if (onPaper && !fromLeftEdge) return;
    exitGesture = {
      x: touch.clientX, y: touch.clientY, at: Date.now(),
      mode: fromLeftEdge ? "back" : "pull"
    };
  }, { passive: true });
  document.addEventListener("touchcancel", function () { exitGesture = null; }, { passive: true });
  document.addEventListener("touchend", function (event) {
    if (!exitGesture) return;
    const gesture = exitGesture;
    exitGesture = null;
    if (!overlay.hidden || pending !== undefined || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - gesture.x;
    const dy = touch.clientY - gesture.y;
    const withinDuration = Date.now() - gesture.at <= 1600;
    const pullDown = gesture.mode === "pull" && dy >= 100 && Math.abs(dx) <= 70;
    const swipeBack = gesture.mode === "back" && dx >= 100 && Math.abs(dy) <= 70;
    if (withinDuration && (pullDown || swipeBack)) {
      const now = Date.now();
      if (now - lastGestureExitAt < 2800) return;
      lastGestureExitAt = now;
      window.location.href = ${JSON.stringify(CLOSE_URL)};
    }
  }, { passive: true });
  appearance.addEventListener("click", openAppearance);
  document.getElementById("closeAppearance").addEventListener("click", closeAppearance);
  document.getElementById("cancelAppearance").addEventListener("click", closeAppearance);
  applyButton.addEventListener("click", applyAppearance);
  overlay.addEventListener("click", event => { if (event.target === overlay) closeAppearance(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !overlay.hidden) closeAppearance(); });
  for (const option of document.querySelectorAll("[data-theme]")) {
    option.addEventListener("click", () => { draftTheme = option.dataset.theme; previewAppearance(); });
  }
  function onOpacityChange() { draftOpacity = clamp(opacitySlider.value); previewAppearance(); }
  opacitySlider.addEventListener("input", onOpacityChange);
  opacitySlider.addEventListener("change", onOpacityChange);

  // Saving is confirmed independently of WebView closing; window.close() may be ignored on iOS.
  window.finishSave = function (ok, message) {
    if (!pending || pending.kind !== "all") return;
    clearTimeout(timeout);
    if (ok) {
      saved = pending.text;
      savedTheme = pending.theme;
      savedOpacity = pending.opacity;
      chosenTheme = savedTheme;
      chosenOpacity = savedOpacity;
    }
    pending = undefined;
    feedback.dataset.kind = ok ? "saved" : "error";
    feedback.textContent = ok ? "Saved ✓  ·  Swipe down outside note or tap ×" : message;
    updateButtons();
    if (ok) {
      try { window.close(); } catch (_) {}
    }
  };
  memo.addEventListener("input", function () {
    feedback.dataset.kind = "";
    feedback.textContent = "";
    resizeMemo();
    updateButtons();
  });
  clear.addEventListener("click", function () {
    memo.value = "";
    feedback.dataset.kind = "";
    feedback.textContent = "";
    resizeMemo();
    memo.focus();
    updateButtons();
  });
  save.addEventListener("click", function () {
    if (pending !== undefined) return;
    const payload = {
      text: memo.value,
      theme: chosenTheme,
      opacity: chosenOpacity,
      textChanged: memo.value !== saved,
      themeChanged: chosenTheme !== savedTheme,
      opacityChanged: chosenOpacity !== savedOpacity
    };
    try {
      pending = { kind: "all", text: payload.text, theme: payload.theme, opacity: payload.opacity };
      feedback.dataset.kind = "";
      feedback.textContent = "Saving…";
      updateButtons();
      requestNative(${JSON.stringify(SAVE_ALL_URL)}, payload);
      timeout = setTimeout(function () {
        window.finishSave(false, "Couldn’t confirm save. Try again.");
      }, 20000);
    } catch (error) {
      if (pending !== undefined) window.finishSave(false, "Couldn’t save. Try again.");
      else feedback.textContent = "Couldn’t save. Try again.";
    }
  });
  updateButtons();
</script>
</body>
</html>`
}

// Save commits text + theme + transparency together and verifies the Keychain readback.
async function editNote(initialText, rawParameter = "", legacyTheme = null, legacyOpacityOverride = null) {
  const input = String(rawParameter ?? "").trim()
  const parsed = parseWidgetParameter(input)
  const noteId = parsed.noteId
  const initialState = readMemo(noteId)
  const parameter = input ? parsed.theme : legacyTheme
  const slot = noteId !== null ? "default" : parameter || "default"
  // Named notes keep one saved opacity regardless of the initial parameter.
  const explicit = noteId === null && (input ? parsed.explicitTransparency :
    (typeof legacyOpacityOverride === "number" && Number.isFinite(legacyOpacityOverride)))
  const currentOpacity = input
    ? resolvedTransparency(initialState, input, parsed)
    : explicit ? legacyOpacityOverride : savedTransparency(initialState, parameter)
  const initialTheme = selectedTheme(initialState, parameter, noteId)
  const view = new WebView()
  await view.loadHTML(editorHTML(initialText, {
    theme: initialTheme, opacity: currentOpacity, lockedOpacity: false,
    overrideOpacity: null
  }))
  let busy = false
  let savedText = initialText

  async function acknowledge(functionName, ok, message) {
    try {
      await view.evaluateJavaScript(
        "window." + functionName + "(" + JSON.stringify(ok) + "," + JSON.stringify(message) + "); true",
        false
      )
    } catch (error) {
      console.log("Sticky Note confirmation unavailable: " + String(error))
    }
  }

  async function saveAllRequest(url) {
    if (busy) return
    busy = true
    try {
      const payload = JSON.parse(decodeURIComponent(url.slice(SAVE_ALL_URL.length)))
      if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
          typeof payload.text !== "string" || payload.text.length > MAX_LENGTH ||
          normalizeTheme(payload.theme) !== payload.theme ||
          typeof payload.opacity !== "number" || !Number.isFinite(payload.opacity) ||
          payload.opacity < 0 || payload.opacity > 100 ||
          typeof payload.textChanged !== "boolean" ||
          typeof payload.themeChanged !== "boolean" ||
          typeof payload.opacityChanged !== "boolean") {
        throw new Error("Invalid save payload")
      }
      if (!payload.text && savedText && payload.text !== savedText) {
        const alert = new Alert()
        alert.title = "Clear memo?"
        alert.addDestructiveAction("Clear")
        alert.addCancelAction("Cancel")
        if ((await alert.presentAlert()) !== 0) {
          await acknowledge("finishSave", false, "Canceled · Your note was not cleared.")
          return
        }
      }
      const next = readMemo(noteId)
      next.text = payload.text
      next.themes[slot] = payload.theme
      if (explicit) {
        if (!next.parameterOpacities || typeof next.parameterOpacities !== "object" ||
            Array.isArray(next.parameterOpacities)) next.parameterOpacities = {}
        next.parameterOpacities[input || String(legacyOpacityOverride)] = payload.opacity
      } else {
        if (!next.opacities || typeof next.opacities !== "object" ||
            Array.isArray(next.opacities)) next.opacities = {}
        next.opacities[slot] = payload.opacity
      }
      Keychain.set(memoStorageKey(noteId), JSON.stringify(next))
      const verify = readMemo(noteId)
      if (verify.text !== payload.text || verify.themes[slot] !== payload.theme ||
          (explicit
            ? verify.parameterOpacities?.[input || String(legacyOpacityOverride)] !== payload.opacity
            : verify.opacities?.[slot] !== payload.opacity)) {
        throw new Error("Save readback mismatch")
      }
      savedText = payload.text
      await acknowledge("finishSave", true, "Saved ✓")
    } catch (error) {
      console.log("Sticky Note unified save error: " + String(error))
      await acknowledge("finishSave", false, "Couldn’t save. Try again.")
    } finally {
      busy = false
    }
  }

  let lastCloseAttemptAt = 0
  // Exit gesture uses a best-effort Scriptable relaunch; no official WebView.dismiss() API.
  async function closeRequest() {
    if (busy || Date.now() - lastCloseAttemptAt < 2800) return
    busy = true
    try {
      let hasUnsaved = true
      try {
        hasUnsaved = (await view.evaluateJavaScript("window.hasUnsavedChanges()", false)) !== false
      } catch (error) {}
      if (hasUnsaved) {
        const alert = new Alert()
        alert.title = "Discard changes?"
        alert.addDestructiveAction("Discard")
        alert.addCancelAction("Keep editing")
        if ((await alert.presentAlert()) !== 0) return
      }
      const scriptURL = URLScheme.forRunningScript()
      const separator = scriptURL.includes("?") ? "&" : "?"
      lastCloseAttemptAt = Date.now()
      Safari.open(scriptURL + separator + DISMISS_PARAM + "=1")
    } catch (error) {
      lastCloseAttemptAt = 0
      await showMessage("Couldn’t close memo", "Use the system Close control.")
    } finally {
      busy = false
    }
  }

  view.shouldAllowRequest = request => {
    const url = request.url
    if (url.startsWith(SAVE_ALL_URL)) void saveAllRequest(url)
    else if (url === CLOSE_URL || url === CLOSE_URL + "/") void closeRequest()
    return url === "about:blank"
  }
  await view.present(true)
}

// Entry point: render a Widget on the Home Screen, or open the editor when tapped.
async function main() {
  if (!config.runsInWidget && args.queryParameters?.[DISMISS_PARAM] === "1") {
    Script.complete()
    return
  }

  const rawParameter = String((config.runsInWidget ? args.widgetParameter : args.queryParameters?.widgetParameter) ?? "").trim()
  let settings
  try {
    settings = parseWidgetParameter(rawParameter)
  } catch (error) {
    // Never silently fall back to the shared memo when a named parameter is invalid.
    if (config.runsInWidget) {
      const widget = new ListWidget()
      widget.backgroundColor = new Color("#F7F2E8")
      const scriptURL = URLScheme.forRunningScript()
      const separator = scriptURL.includes("?") ? "&" : "?"
      widget.url = scriptURL + separator + "widgetParameter=" + encodeURIComponent(rawParameter)
      widget.setPadding(12, 12, 12, 12)
      const title = widget.addText("Invalid Note ID")
      title.font = Font.semiboldSystemFont(14)
      title.textColor = new Color("#204B4A")
      widget.addSpacer(6)
      const hint = widget.addText("Edit Widget → Parameter\nExample: work,dark,50")
      hint.font = Font.systemFont(12)
      hint.textColor = new Color("#204B4A")
      widget.addSpacer()
      Script.setWidget(widget)
    } else {
      await showMessage("Invalid Note ID", String(error.message || error))
    }
    Script.complete()
    return
  }

  let state = { text: "", themes: {} }
  let readFailed = false
  try {
    state = readMemo(settings.noteId)
  } catch (error) {
    readFailed = true
  }

  if (config.runsInWidget) {
    const opacity = resolvedTransparency(state, rawParameter, settings)
    Script.setWidget(makeWidget(state, config.widgetFamily, readFailed, settings.theme, opacity, settings.explicitTransparency, rawParameter, settings.noteId))
  } else if (readFailed) {
    await showMessage("Couldn’t load memo", "Try again.")
  } else {
    try {
      const opacityParam = args.queryParameters?.widgetOpacityOverride
      const override = opacityParam != null && isTransparencyNumber(opacityParam)
        ? transparencyFromParameter(opacityParam) : null
      await editNote(state.text, rawParameter, normalizeTheme(args.queryParameters?.widgetTheme), override)
    } catch (error) {
      await showMessage("Couldn’t open editor", "Try again.")
    }
  }
  Script.complete()
}

await main()
// Powered by andyveloper
