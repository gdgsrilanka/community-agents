import type { Catalog } from './catalog.js'
import { TOOLS } from './manifest.js'

// The ecosystem page on GitHub Pages: every agent, what it may do, and how
// it did on its evals. The platform reads catalog.json next to it.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const EFFECT_LABEL = { read: 'reads', draft: 'drafts', direct: 'changes' }

export function renderSite(catalog: Catalog) {
  const cards = catalog.agents
    .map((agent) => {
      const v = agent.versions[0]!
      const m = v.manifest
      const tools = m.tools
        .filter((t) => t !== 'finish')
        .map((t) => {
          const effect = TOOLS[t]?.effect ?? 'read'
          return `<li><code>${esc(t)}</code> <span class="effect ${effect}">${EFFECT_LABEL[effect]}</span></li>`
        })
        .join('')
      const evals = v.evalSummary
        ? `<p class="evals ${v.evalSummary.passed ? 'pass' : 'fail'}">Evals ${v.evalSummary.passed ? 'passed' : 'failed'} on ${v.evalSummary.items} items (${esc(v.evalSummary.ranAt.slice(0, 10))})</p>`
        : '<p class="evals none">Not evaluated yet</p>'
      return `<article id="${esc(agent.id)}">
  <h2>${m.emoji ? `${esc(m.emoji)} ` : ''}${esc(m.name)}</h2>
  <p class="meta"><code>${esc(agent.id)}</code> · v${esc(agent.latest)} · ${esc(m.input.scope)} · ${esc(m.model)}${m.triggers.schedule ? ` · runs ${esc(m.triggers.schedule)}` : ''}</p>
  <p>${esc(m.description)}</p>
  <ul class="tools">${tools}</ul>
  ${evals}
  <p class="links"><a href="https://github.com/${esc(catalog.repo)}/tree/${esc(v.tag)}/agents/${esc(agent.id)}">Source</a> · ${agent.versions.length} version${agent.versions.length === 1 ? '' : 's'}</p>
</article>`
    })
    .join('\n')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Community Agents</title>
<style>
:root { --bg: #fff; --fg: #202124; --muted: #5f6368; --line: #dadce0; --accent: #1a73e8; --pass: #188038; --fail: #c5221f; }
@media (prefers-color-scheme: dark) { :root { --bg: #202124; --fg: #e8eaed; --muted: #9aa0a6; --line: #3c4043; --accent: #8ab4f8; --pass: #81c995; --fail: #f28b82; } }
body { margin: 0; background: var(--bg); color: var(--fg); font: 15px/1.5 system-ui, sans-serif; }
main { max-width: 960px; margin: 0 auto; padding: 32px 16px; }
h1 { font-weight: 400; font-size: 32px; margin: 0 0 8px; }
.lead { color: var(--muted); margin: 0 0 24px; }
.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
article { border: 1px solid var(--line); border-radius: 8px; padding: 16px; }
h2 { font-size: 18px; font-weight: 500; margin: 0; }
.meta, .links, .evals { color: var(--muted); font-size: 13px; }
.tools { padding: 0; list-style: none; font-size: 13px; }
.effect { color: var(--muted); }
.effect.direct { color: var(--fail); }
.evals.pass { color: var(--pass); }
.evals.fail { color: var(--fail); }
a { color: var(--accent); }
</style>
</head>
<body>
<main>
<h1>Community Agents</h1>
<p class="lead">AI agents for GDG Sri Lanka events, declared in <a href="https://github.com/${esc(catalog.repo)}">${esc(catalog.repo)}</a>. Organizers install them per event from the dashboard. Anything an agent drafts waits for a person to approve it.</p>
<div class="grid">
${cards || '<p>No agents released yet.</p>'}
</div>
</main>
</body>
</html>
`
}
