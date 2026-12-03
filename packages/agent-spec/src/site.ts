import { Marked } from 'marked'
import type { Catalog, CatalogAgent, CatalogVersion } from './catalog.js'
import { TOOLS } from './manifest.js'

// The ecosystem site on GitHub Pages: a registry of every agent with a page
// each, in Google's colours and type, light and dark. catalog.json, which
// the platform installs from, sits next to it. Everything is static; the
// only script filters the registry and remembers the theme.

/** Each agent's logo.svg, by agent id. */
export type Logos = ReadonlyMap<string, string>

/** A file of the site: a page, or an agent's logo. */
export type SiteFile = { path: string; content: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// READMEs are reviewed in PRs, but raw HTML in them still isn't rendered.
const markdown = new Marked({
  gfm: true,
  renderer: { html: ({ text }) => esc(text) },
})

const SCOPES: Record<string, string> = {
  event: 'Whole event',
  workstream: 'Workstream',
  cfp: 'CFP proposals',
  registrations: 'Codelab registrations',
}

const EFFECTS = {
  read: ['Reads', 'green'],
  draft: ['Drafts for approval', 'blue'],
  direct: ['Changes data', 'yellow'],
} as const

const ICONS = {
  github:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 7a5 5 0 100 10 5 5 0 000-10zM2 13h2a1 1 0 100-2H2a1 1 0 100 2zm18 0h2a1 1 0 100-2h-2a1 1 0 100 2zM11 2v2a1 1 0 102 0V2a1 1 0 10-2 0zm0 18v2a1 1 0 102 0v-2a1 1 0 10-2 0zM5.99 4.58a1 1 0 10-1.41 1.41l1.06 1.06a1 1 0 101.41-1.41L5.99 4.58zm12.37 12.37a1 1 0 10-1.41 1.41l1.06 1.06a1 1 0 101.41-1.41l-1.06-1.06zm1.06-10.96a1 1 0 10-1.41-1.41l-1.06 1.06a1 1 0 101.41 1.41l1.06-1.06zM7.05 18.36a1 1 0 10-1.41-1.41l-1.06 1.06a1 1 0 101.41 1.41l1.06-1.06z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 109 9c0-.46-.04-.92-.1-1.36a5.39 5.39 0 01-4.4 2.26 5.4 5.4 0 01-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>',
  arrow:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/></svg>',
}

/** Four squares in Google's colours: the community, many agents. */
const LOGO = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true">
  <rect x="3" y="3" width="12" height="12" rx="4" fill="var(--g-blue)"/>
  <rect x="17" y="3" width="12" height="12" rx="6" fill="var(--g-red)"/>
  <rect x="3" y="17" width="12" height="12" rx="6" fill="var(--g-yellow)"/>
  <rect x="17" y="17" width="12" height="12" rx="4" fill="var(--g-green)"/>
</svg>`

const CSS = `
:root {
  --g-blue: #1a73e8; --g-red: #d93025; --g-yellow: #f9ab00; --g-green: #188038;
  --bg: #ffffff; --surface: #f8f9fa; --card: #ffffff; --fg: #1f1f1f; --muted: #5f6368;
  --line: #dadce0; --accent: #1a73e8; --accent-soft: #e8f0fe; --code: #f1f3f4;
  --blue-soft: #e8f0fe; --green-soft: #e6f4ea; --yellow-soft: #fef7e0; --red-soft: #fce8e6;
  --shadow: 0 1px 2px rgba(60,64,67,.12), 0 2px 6px rgba(60,64,67,.08);
  color-scheme: light;
}
:root[data-theme="dark"] {
  --g-blue: #8ab4f8; --g-red: #f28b82; --g-yellow: #fdd663; --g-green: #81c995;
  --bg: #131314; --surface: #1b1b1d; --card: #1e1f20; --fg: #e3e3e3; --muted: #9aa0a6;
  --line: #3c4043; --accent: #8ab4f8; --accent-soft: #1f3760; --code: #282a2c;
  --blue-soft: #1f3760; --green-soft: #173c26; --yellow-soft: #3d3216; --red-soft: #4a2420;
  --shadow: 0 1px 3px rgba(0,0,0,.5);
  color-scheme: dark;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --g-blue: #8ab4f8; --g-red: #f28b82; --g-yellow: #fdd663; --g-green: #81c995;
    --bg: #131314; --surface: #1b1b1d; --card: #1e1f20; --fg: #e3e3e3; --muted: #9aa0a6;
    --line: #3c4043; --accent: #8ab4f8; --accent-soft: #1f3760; --code: #282a2c;
    --blue-soft: #1f3760; --green-soft: #173c26; --yellow-soft: #3d3216; --red-soft: #4a2420;
    --shadow: 0 1px 3px rgba(0,0,0,.5);
    color-scheme: dark;
  }
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.6 'Google Sans', 'Google Sans Text', Roboto, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
code, pre { font-family: 'Google Sans Code', 'Roboto Mono', ui-monospace, monospace; font-size: .9em; }
:not(pre) > code { background: var(--code); padding: .1em .4em; border-radius: 6px; }
pre { background: var(--code); padding: 16px; border-radius: 12px; overflow: auto; line-height: 1.5; }
svg { width: 1em; height: 1em; }
.wrap { max-width: 1160px; margin: 0 auto; padding: 0 24px; }

/* Top bar */
header.top { position: sticky; top: 0; z-index: 10; background: color-mix(in srgb, var(--bg) 85%, transparent); backdrop-filter: blur(12px); border-bottom: 1px solid var(--line); }
header.top .wrap { display: flex; align-items: center; gap: 24px; height: 64px; }
.brand { display: flex; align-items: center; gap: 10px; color: var(--fg); font-size: 20px; font-weight: 500; }
.brand:hover { text-decoration: none; }
.brand .logo { width: 28px; height: 28px; }
.brand small { color: var(--muted); font-weight: 400; }
nav.links { display: flex; gap: 4px; margin-left: auto; }
nav.links a, .icon-btn { color: var(--muted); padding: 8px 12px; border-radius: 999px; font-size: 15px; display: inline-flex; align-items: center; gap: 6px; }
nav.links a:hover, .icon-btn:hover { background: var(--surface); color: var(--fg); text-decoration: none; }
.icon-btn { border: 0; background: none; cursor: pointer; font: inherit; }
.icon-btn svg { width: 20px; height: 20px; }
:root .theme-dark { display: none; }
:root[data-theme="dark"] .theme-dark { display: inline; } :root[data-theme="dark"] .theme-light { display: none; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .theme-dark { display: inline; } :root:not([data-theme="light"]) .theme-light { display: none; } }
@media (max-width: 720px) { nav.links .hide-sm { display: none; } header.top .wrap { gap: 8px; padding: 0 16px; } .brand small { display: none; } .brand { font-size: 17px; } .wrap { padding: 0 16px; } }
body { overflow-x: hidden; } .agent-head > div { min-width: 0; }

/* Hero */
.hero { position: relative; overflow: hidden; padding: 96px 0 72px; border-bottom: 1px solid var(--line); }
.hero::before { content: ''; position: absolute; inset: 0; background-image: radial-gradient(var(--line) 1px, transparent 1px); background-size: 24px 24px; mask-image: radial-gradient(ellipse at top, #000 30%, transparent 75%); opacity: .7; }
.hero .blob { position: absolute; width: 420px; height: 420px; border-radius: 50%; filter: blur(90px); opacity: .18; }
.blob.b1 { background: var(--g-blue); top: -160px; left: -80px; } .blob.b2 { background: var(--g-red); top: -120px; right: 10%; }
.blob.b3 { background: var(--g-yellow); bottom: -220px; left: 35%; } .blob.b4 { background: var(--g-green); bottom: -180px; right: -100px; }
.hero .wrap { position: relative; display: grid; grid-template-columns: 1.1fr .9fr; gap: 56px; align-items: center; }
@media (max-width: 900px) { .hero .wrap { grid-template-columns: 1fr; } .hero { padding: 64px 0 48px; } }
.eyebrow { display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px; background: var(--card); border: 1px solid var(--line); color: var(--muted); font-size: 14px; }
.eyebrow .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--g-green); box-shadow: 0 0 0 4px var(--green-soft); }
h1 { font-size: clamp(40px, 6vw, 64px); line-height: 1.08; font-weight: 500; letter-spacing: -1.5px; margin: 20px 0; }
h1 .c1 { color: var(--g-blue); } h1 .c2 { color: var(--g-red); } h1 .c3 { color: var(--g-yellow); } h1 .c4 { color: var(--g-green); }
.lead { font-size: 19px; color: var(--muted); max-width: 560px; margin: 0 0 32px; }
.ctas { display: flex; flex-wrap: wrap; gap: 12px; }
.btn { display: inline-flex; align-items: center; gap: 8px; padding: 12px 24px; border-radius: 999px; font-weight: 500; font-size: 15px; border: 1px solid transparent; }
.btn:hover { text-decoration: none; box-shadow: var(--shadow); }
.btn.primary { background: var(--accent); color: var(--bg); }
.btn.secondary { border-color: var(--line); color: var(--fg); background: var(--card); }
.btn svg { width: 18px; height: 18px; }
.terminal { background: var(--card); border: 1px solid var(--line); border-radius: 16px; box-shadow: var(--shadow); overflow: hidden; }
.terminal .bar { display: flex; gap: 6px; padding: 12px 16px; border-bottom: 1px solid var(--line); align-items: center; }
.terminal .bar i { width: 10px; height: 10px; border-radius: 50%; display: block; }
.terminal .bar span { margin-left: 8px; color: var(--muted); font-size: 13px; font-family: 'Google Sans Code', monospace; }
.terminal pre { margin: 0; background: none; border-radius: 0; font-size: 13.5px; }
.k { color: var(--g-blue); } .s { color: var(--g-green); } .n { color: var(--g-red); } .cm { color: var(--muted); }

/* Sections */
section.block { padding: 80px 0; }
section.block.alt { background: var(--surface); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
h2 { font-size: clamp(28px, 4vw, 40px); font-weight: 500; letter-spacing: -.5px; margin: 0 0 12px; line-height: 1.2; }
.sub { color: var(--muted); font-size: 18px; margin: 0 0 40px; max-width: 720px; }
.steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
.safety { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
@media (max-width: 900px) { .steps, .safety { grid-template-columns: 1fr 1fr; } }
@media (max-width: 600px) { .steps, .safety { grid-template-columns: 1fr; } }
.tile { background: var(--card); border: 1px solid var(--line); border-radius: 20px; padding: 24px; }
.tile .num { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; font-weight: 500; margin-bottom: 16px; }
.tile h3 { margin: 0 0 8px; font-size: 19px; font-weight: 500; }
.tile p { margin: 0; color: var(--muted); font-size: 15px; }
.tone-blue { background: var(--blue-soft); color: var(--g-blue); } .tone-red { background: var(--red-soft); color: var(--g-red); }
.tone-yellow { background: var(--yellow-soft); color: var(--g-yellow); } .tone-green { background: var(--green-soft); color: var(--g-green); }

/* Registry */
.toolbar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 24px; }
.search { flex: 1 1 280px; display: flex; align-items: center; gap: 10px; background: var(--card); border: 1px solid var(--line); border-radius: 999px; padding: 0 18px; height: 48px; color: var(--muted); }
.search:focus-within { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.search input { border: 0; outline: 0; background: none; color: var(--fg); font: inherit; width: 100%; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { border: 1px solid var(--line); background: var(--card); color: var(--fg); border-radius: 8px; padding: 6px 14px; font: inherit; font-size: 14px; cursor: pointer; }
.chip[aria-pressed="true"] { background: var(--accent-soft); border-color: transparent; color: var(--accent); font-weight: 500; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 20px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 20px; padding: 24px; display: flex; flex-direction: column; gap: 14px; color: var(--fg); transition: box-shadow .2s, transform .2s, border-color .2s; }
.card:hover { text-decoration: none; box-shadow: var(--shadow); transform: translateY(-2px); border-color: transparent; }
.card .head { display: flex; gap: 14px; align-items: center; }
.avatar { width: 48px; height: 48px; flex: none; border-radius: 14px; display: grid; place-items: center; font-size: 24px; }
.avatar.logo-tile { background: var(--surface); border: 1px solid var(--line); }
.avatar.logo-tile img { width: 82%; height: 82%; }
.card h3 { margin: 0; font-size: 19px; font-weight: 500; }
.meta { color: var(--muted); font-size: 13px; font-family: 'Google Sans Code', monospace; }
.card p { margin: 0; color: var(--muted); font-size: 15px; flex: 1; }
.badges { display: flex; flex-wrap: wrap; gap: 6px; }
.badge { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 500; padding: 4px 10px; border-radius: 999px; }
.badge.outline { border: 1px solid var(--line); color: var(--muted); font-weight: 400; }
.card .foot { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--line); padding-top: 14px; font-size: 14px; color: var(--accent); font-weight: 500; }
.card .foot svg { width: 18px; height: 18px; }
.empty { display: none; text-align: center; color: var(--muted); padding: 48px; border: 1px dashed var(--line); border-radius: 20px; }
.contribute { margin-top: 48px; display: flex; flex-wrap: wrap; gap: 24px; align-items: center; justify-content: space-between; background: var(--card); border: 1px solid var(--line); border-radius: 24px; padding: 32px; }
.contribute h3 { margin: 0 0 4px; font-size: 22px; font-weight: 500; }
.contribute p { margin: 0; color: var(--muted); }

/* Agent page */
.crumbs { color: var(--muted); font-size: 14px; padding-top: 32px; }
.agent-head { display: flex; gap: 20px; align-items: center; padding: 24px 0 32px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
.agent-head .avatar { width: 72px; height: 72px; font-size: 36px; border-radius: 20px; }
.agent-head h1 { font-size: clamp(32px, 5vw, 44px); margin: 0; letter-spacing: -.8px; }
.agent-head p { margin: 4px 0 0; color: var(--muted); max-width: 720px; }
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 48px; padding: 40px 0 80px; }
@media (max-width: 900px) { .layout { grid-template-columns: minmax(0, 1fr); } }
.side { display: flex; flex-direction: column; gap: 20px; }
.panel { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 20px; }
.panel h4 { margin: 0 0 12px; font-size: 14px; font-weight: 500; color: var(--muted); text-transform: uppercase; letter-spacing: .6px; }
dl.facts { display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; margin: 0; font-size: 14px; }
dl.facts dt { color: var(--muted); } dl.facts dd { margin: 0; }
.tools { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
.tools li { display: grid; gap: 2px; font-size: 14px; }
.tools li span.sum { color: var(--muted); font-size: 13px; }
.metrics { display: grid; gap: 6px; font-size: 14px; }
.metrics div { display: flex; justify-content: space-between; gap: 12px; }
.metrics .pass { color: var(--g-green); } .metrics .fail { color: var(--g-red); }
.readme > h1:first-child { display: none; }
.readme h1 { font-size: 32px; letter-spacing: -.5px; margin-top: 0; } .readme h2 { font-size: 24px; margin-top: 32px; } .readme h3 { font-size: 19px; font-weight: 500; }
.readme table { display: block; overflow-x: auto; border-collapse: collapse; width: 100%; font-size: 14px; margin: 16px 0; }
.readme th, .readme td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); }
.readme th { color: var(--muted); font-weight: 500; }
details.prompt { margin-top: 40px; border: 1px solid var(--line); border-radius: 16px; padding: 4px 20px; background: var(--card); }
details.prompt summary { cursor: pointer; padding: 14px 0; font-weight: 500; }
details.prompt pre { white-space: pre-wrap; }
.versions { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; font-size: 14px; }
.versions li { display: flex; justify-content: space-between; }

footer.bottom { border-top: 1px solid var(--line); padding: 32px 0 48px; color: var(--muted); font-size: 14px; }
footer.bottom .wrap { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; }
footer.bottom .colors { display: flex; gap: 4px; } footer.bottom .colors i { width: 24px; height: 4px; border-radius: 2px; display: block; }
`

const THEME_SCRIPT = `<script>
(() => {
  const root = document.documentElement
  try { const t = localStorage.getItem('theme'); if (t) root.dataset.theme = t } catch {}
  addEventListener('DOMContentLoaded', () => {
    document.querySelector('[data-toggle-theme]')?.addEventListener('click', () => {
      const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
      root.dataset.theme = dark ? 'light' : 'dark'
      try { localStorage.setItem('theme', root.dataset.theme) } catch {}
    })
  })
})()
</script>`

const FILTER_SCRIPT = `<script>
(() => {
  const cards = [...document.querySelectorAll('[data-agent]')]
  const input = document.querySelector('#q')
  const chips = [...document.querySelectorAll('[data-scope]')]
  const empty = document.querySelector('.empty')
  let scope = ''
  const apply = () => {
    const q = input.value.trim().toLowerCase()
    let shown = 0
    for (const c of cards) {
      const ok = (!scope || c.dataset.scopeOf === scope) && (!q || c.dataset.agent.includes(q))
      c.hidden = !ok
      if (ok) shown++
    }
    empty.style.display = shown ? 'none' : 'block'
  }
  input.addEventListener('input', apply)
  for (const chip of chips) chip.addEventListener('click', () => {
    scope = chip.dataset.scope
    for (const c of chips) c.setAttribute('aria-pressed', String(c === chip))
    apply()
  })
})()
</script>`

/** The agent's logo if it has one, else its emoji on a coloured tile. */
function avatar(agent: CatalogAgent, base: string, logos: Logos) {
  const m = agent.versions[0]!.manifest
  if (logos.has(agent.id))
    return `<div class="avatar logo-tile"><img src="${base}agents/${esc(agent.id)}/logo.svg" alt=""></div>`
  return `<div class="avatar tone-${toneOf(agent.id)}">${m.emoji ? esc(m.emoji) : esc(m.name[0] ?? '?')}</div>`
}

const TONES = ['blue', 'red', 'yellow', 'green'] as const
const toneOf = (id: string) =>
  TONES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length]

function page(opts: {
  title: string
  description: string
  base: string
  repo: string
  body: string
  scripts?: string
}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&family=Google+Sans+Code:wght@400;500&display=swap" rel="stylesheet">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(
    LOGO.replace(/var\(--g-blue\)/g, '#4285f4')
      .replace(/var\(--g-red\)/g, '#ea4335')
      .replace(/var\(--g-yellow\)/g, '#fbbc04')
      .replace(/var\(--g-green\)/g, '#34a853')
      .replace('class="logo" ', 'xmlns="http://www.w3.org/2000/svg" '),
  )}">
<style>${CSS}</style>
${THEME_SCRIPT}
</head>
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="${opts.base}">${LOGO}Community Agents <small>GDG Sri Lanka</small></a>
  <nav class="links">
    <a href="${opts.base}#agents">Agents</a>
    <a class="hide-sm" href="${opts.base}#how">How it works</a>
    <a class="hide-sm" href="${opts.base}catalog.json">Catalog</a>
    <a href="https://github.com/${esc(opts.repo)}" aria-label="GitHub">${ICONS.github}<span class="hide-sm">GitHub</span></a>
    <button class="icon-btn" type="button" data-toggle-theme aria-label="Switch light or dark theme"><span class="theme-light">${ICONS.moon}</span><span class="theme-dark">${ICONS.sun}</span></button>
  </nav>
</div></header>
${opts.body}
<footer class="bottom"><div class="wrap">
  <span>Built by the GDG Sri Lanka community · <a href="https://github.com/${esc(opts.repo)}">${esc(opts.repo)}</a></span>
  <span class="colors"><i style="background:var(--g-blue)"></i><i style="background:var(--g-red)"></i><i style="background:var(--g-yellow)"></i><i style="background:var(--g-green)"></i></span>
</div></footer>
${opts.scripts ?? ''}
</body>
</html>
`
}

const effectBadge = (effect: keyof typeof EFFECTS) => {
  const [label, tone] = EFFECTS[effect]
  return `<span class="badge tone-${tone}">${label}</span>`
}

const evalBadge = (v: CatalogVersion) =>
  v.evalSummary
    ? `<span class="badge tone-${v.evalSummary.passed ? 'green' : 'red'}">Evals ${v.evalSummary.passed ? 'passed' : 'failed'}</span>`
    : ''

function card(agent: CatalogAgent, logos: Logos) {
  const v = agent.versions[0]!
  const m = v.manifest
  const effects = new Set(
    m.tools
      .filter((t) => t !== 'finish')
      .map((t) => TOOLS[t]?.effect ?? 'read'),
  )
  const search = [agent.id, m.name, m.description, ...m.tools]
    .join(' ')
    .toLowerCase()
  return `<a class="card" href="agents/${esc(agent.id)}/" data-agent="${esc(search)}" data-scope-of="${esc(m.input.scope)}">
  <div class="head">
    ${avatar(agent, '', logos)}
    <div><h3>${esc(m.name)}</h3><div class="meta">${esc(agent.id)} · v${esc(agent.latest)}</div></div>
  </div>
  <p>${esc(m.description)}</p>
  <div class="badges">
    <span class="badge outline">${esc(SCOPES[m.input.scope] ?? m.input.scope)}</span>
    ${m.triggers.schedule ? `<span class="badge outline">Runs ${esc(m.triggers.schedule)}</span>` : ''}
    ${[...effects].map((e) => effectBadge(e)).join('')}
    ${evalBadge(v)}
  </div>
  <div class="foot">View agent ${ICONS.arrow}</div>
</a>`
}

function indexPage(catalog: Catalog, logos: Logos) {
  const scopes = [
    ...new Set(catalog.agents.map((a) => a.versions[0]!.manifest.input.scope)),
  ]
  const sample =
    catalog.agents.find((a) => a.id === 'curator') ?? catalog.agents[0]
  const m = sample?.versions[0]!.manifest
  const yaml = m
    ? [
        `<span class="cm"># agents/${esc(m.id)}/agent.yaml</span>`,
        `<span class="k">id</span>: <span class="s">${esc(m.id)}</span>`,
        `<span class="k">name</span>: <span class="s">${esc(m.name)}</span>`,
        `<span class="k">model</span>: <span class="s">${esc(m.model)}</span>`,
        `<span class="k">input</span>:`,
        `  <span class="k">scope</span>: <span class="s">${esc(m.input.scope)}</span>`,
        `<span class="k">tools</span>:`,
        ...m.tools.map((t) => `  - <span class="s">${esc(t)}</span>`),
        `<span class="k">limits</span>: { <span class="k">calls</span>: <span class="n">${m.limits.calls}</span>, <span class="k">writes</span>: <span class="n">${m.limits.writes}</span> }`,
        `<span class="k">role</span>: <span class="s">${esc(m.role)}</span>`,
      ].join('\n')
    : ''
  const body = `
<section class="hero">
  <i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i><i class="blob b4"></i>
  <div class="wrap">
    <div>
      <span class="eyebrow"><span class="dot"></span>${catalog.agents.length} agent${catalog.agents.length === 1 ? '' : 's'} in the registry</span>
      <h1>AI agents for <span class="c1">c</span><span class="c2">o</span><span class="c3">m</span><span class="c4">m</span>unity events</h1>
      <p class="lead">Declare an agent in a few files, release it with a version bump, and organizers install it on their event. It works with the role they give it, and a person approves everything it writes.</p>
      <div class="ctas">
        <a class="btn primary" href="#agents">Browse agents ${ICONS.arrow}</a>
        <a class="btn secondary" href="https://github.com/${esc(catalog.repo)}#adding-or-changing-an-agent">${ICONS.github} Build an agent</a>
      </div>
    </div>
    ${
      yaml
        ? `<div class="terminal"><div class="bar"><i style="background:var(--g-red)"></i><i style="background:var(--g-yellow)"></i><i style="background:var(--g-green)"></i><span>agent.yaml</span></div><pre>${yaml}</pre></div>`
        : ''
    }
  </div>
</section>

<section class="block" id="how">
  <div class="wrap">
    <h2>How it works</h2>
    <p class="sub">Agents are declarative. No code from this repository ever runs on the platform: an agent picks a Gemini model and an allowlist of tools the platform already has.</p>
    <div class="steps">
      <div class="tile"><div class="num tone-blue">1</div><h3>Declare</h3><p>An <code>agent.yaml</code>, a prompt, a README and evals in <code>agents/&lt;id&gt;/</code>. CI checks the format and the tools.</p></div>
      <div class="tile"><div class="num tone-red">2</div><h3>Release</h3><p>Bump <code>VERSION</code> and merge. The agent is tagged, evaluated against anonymized data from past events, and published to this catalog.</p></div>
      <div class="tile"><div class="num tone-green">3</div><h3>Install</h3><p>Organizers install a pinned version on their event from the dashboard. A new release changes nothing until they upgrade.</p></div>
    </div>
  </div>
</section>

<section class="block alt" id="agents">
  <div class="wrap">
    <h2>Agents</h2>
    <p class="sub">Every released agent, ready to install from the events dashboard.</p>
    <div class="toolbar">
      <label class="search">${ICONS.search}<input id="q" type="search" placeholder="Search agents and tools" autocomplete="off"></label>
      <div class="chips">
        <button class="chip" type="button" data-scope="" aria-pressed="true">All</button>
        ${scopes.map((s) => `<button class="chip" type="button" data-scope="${esc(s)}" aria-pressed="false">${esc(SCOPES[s] ?? s)}</button>`).join('')}
      </div>
    </div>
    <div class="grid">
      ${catalog.agents.map((a) => card(a, logos)).join('\n')}
    </div>
    <div class="empty">No agent matches. Try another search.</div>
    <div class="contribute">
      <div><h3>Build your own agent</h3><p>Copy <code>agents/hello-event</code>, describe what it does, and open a pull request.</p></div>
      <a class="btn primary" href="https://github.com/${esc(catalog.repo)}">Contribute on GitHub ${ICONS.arrow}</a>
    </div>
  </div>
</section>

<section class="block">
  <div class="wrap">
    <h2>Safe by design</h2>
    <p class="sub">Agents work on real event data: proposals, registrations and speaker outreach. So the platform treats every agent as untrusted.</p>
    <div class="safety">
      <div class="tile"><div class="num tone-blue">⚙</div><h3>Declarative only</h3><p>A manifest, a prompt and evals. The platform runs the model loop and every tool.</p></div>
      <div class="tile"><div class="num tone-red">◎</div><h3>Its own role</h3><p>Each agent acts as itself, with a role no higher than the organizer who installed it.</p></div>
      <div class="tile"><div class="num tone-yellow">✓</div><h3>People approve</h3><p>Anything an agent writes waits for a person, unless they allow a tool to change data directly.</p></div>
      <div class="tile"><div class="num tone-green">#</div><h3>Pinned and checked</h3><p>Installs keep a copy of one version, verified against its digest. Applicants' data reaches agents anonymized.</p></div>
    </div>
  </div>
</section>
`
  return page({
    title: 'Community Agents',
    description:
      'AI agents for GDG Sri Lanka events: declared in the open, installed per event, approved by people.',
    base: './',
    repo: catalog.repo,
    body,
    scripts: FILTER_SCRIPT,
  })
}

function agentPage(catalog: Catalog, agent: CatalogAgent, logos: Logos) {
  const v = agent.versions[0]!
  const m = v.manifest
  const tools = m.tools
    .filter((t) => t !== 'finish')
    .map((t) => {
      const info = TOOLS[t]
      return `<li><span><code>${esc(t)}</code> ${effectBadge(info?.effect ?? 'read')}</span><span class="sum">${esc(info?.summary ?? '')}</span></li>`
    })
    .join('')
  const evals = v.evalSummary
    ? `<div class="panel"><h4>Evals</h4><div class="metrics">
        ${v.evalSummary.gates.map((g) => `<div><span>${esc(g.metric)} ${esc(g.op)} ${g.value}</span><span class="${g.passed ? 'pass' : 'fail'}">${v.evalSummary!.metrics[g.metric] ?? '—'}</span></div>`).join('')}
        <div class="meta">${v.evalSummary.items} items · ${esc(v.evalSummary.ranAt.slice(0, 10))}</div>
      </div></div>`
    : ''
  const body = `
<div class="wrap">
  <div class="crumbs"><a href="../../#agents">Agents</a> / ${esc(agent.id)}</div>
  <div class="agent-head">
    ${avatar(agent, '../../', logos)}
    <div><h1>${esc(m.name)}</h1><p>${esc(m.description)}</p></div>
  </div>
  <div class="layout">
    <article class="readme">
      ${markdown.parse(v.readme) as string}
      <details class="prompt"><summary>Its instructions (prompt.md)</summary><pre>${esc(v.prompt)}</pre></details>
    </article>
    <aside class="side">
      <div class="panel"><h4>Install</h4><p style="margin:0;font-size:14px;color:var(--muted)">In the events dashboard: <b>AI Agents → Catalog → Install</b>, then pick the role it works with.</p></div>
      <div class="panel"><h4>About</h4><dl class="facts">
        <dt>Version</dt><dd>${esc(v.version)}</dd>
        <dt>Works on</dt><dd>${esc(SCOPES[m.input.scope] ?? m.input.scope)}</dd>
        <dt>Runs</dt><dd>${esc([m.triggers.schedule, m.triggers.manual && 'on demand'].filter(Boolean).join(' and ') || 'never by itself')}</dd>
        <dt>Model</dt><dd>${esc(m.model)}</dd>
        <dt>Role</dt><dd>${esc(m.role)}</dd>
        <dt>Per run</dt><dd>${m.limits.calls} calls, ${m.limits.writes} writes</dd>
        <dt>Authors</dt><dd>${m.authors.map((a) => `<a href="https://github.com/${esc(a.replace(/^@/, ''))}">@${esc(a.replace(/^@/, ''))}</a>`).join(', ')}</dd>
      </dl></div>
      <div class="panel"><h4>What it may do</h4><ul class="tools">${tools}</ul></div>
      ${evals}
      <div class="panel"><h4>Versions</h4><ul class="versions">${agent.versions.map((x) => `<li><a href="https://github.com/${esc(catalog.repo)}/tree/${esc(x.tag)}/agents/${esc(agent.id)}">v${esc(x.version)}</a><span class="meta">${esc(x.publishedAt.slice(0, 10))}</span></li>`).join('')}</ul></div>
    </aside>
  </div>
</div>`
  return page({
    title: `${m.name} · Community Agents`,
    description: m.description,
    base: '../../',
    repo: catalog.repo,
    body,
  })
}

/** Every page of the site, by path. */
export function renderSite(
  catalog: Catalog,
  logos: Logos = new Map(),
): Array<SiteFile> {
  return [
    { path: 'index.html', content: indexPage(catalog, logos) },
    ...catalog.agents.flatMap((agent) => [
      {
        path: `agents/${agent.id}/index.html`,
        content: agentPage(catalog, agent, logos),
      },
      ...(logos.has(agent.id)
        ? [
            {
              path: `agents/${agent.id}/logo.svg`,
              content: logos.get(agent.id)!,
            },
          ]
        : []),
    ]),
  ]
}
