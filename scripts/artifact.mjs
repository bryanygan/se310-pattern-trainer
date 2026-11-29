// Turns the single-file build (dist/index.html) into a claude.ai Artifact page (dist/artifact.html):
// the Artifact host supplies <!doctype>/<head>/<body>, so the page is just title + style + content + script.
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist/index.html', 'utf8');
const pick = (re, label) => {
  const m = html.match(re);
  if (!m) throw new Error(`could not find ${label} in dist/index.html`);
  return m[1];
};
const script = pick(/<script type="module"[^>]*>([\s\S]*?)<\/script>/, 'module script');
const style = pick(/<style[^>]*>([\s\S]*?)<\/style>/, 'style');

const page = `<title>SE310 Pattern Trainer</title>
<style>${style}</style>
<div id="app" data-host="artifact"></div>
<script type="module">${script}</script>
`;
writeFileSync('dist/artifact.html', page);
console.log(`dist/artifact.html ${(page.length / 1024).toFixed(0)} KB`);
