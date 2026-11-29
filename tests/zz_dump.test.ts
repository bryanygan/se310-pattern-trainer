// @vitest-environment jsdom
import { it } from 'vitest';
import { generateLaidOut } from '../src/generator/weave';
import { renderDiagram, svgToString } from '../src/render/svg';
import { DEFAULT_OPTIONS } from '../src/generator/options';
it('dump', async () => {
  const fs = require('fs');
  const jobs = (process.env.DUMP ?? 'medium:vehicles:a').split(',');
  for (const j of jobs) {
    const [size, domain, seed, mode] = j.split(':');
    const { diagram, layout } = await generateLaidOut({ ...DEFAULT_OPTIONS, seed, size: size as any, domain: domain as any });
    const colors: Record<string,string> = {}; const pal = ['#d62728','#1f77b4','#2ca02c','#9467bd','#ff7f0e','#17becf','#e377c2','#8c564b','#bcbd22'];
    diagram.answerKey.instances.forEach((i, k) => colors[i.id] = pal[k % pal.length]);
    const svg = renderDiagram(diagram, layout, mode === 'study' ? { study: { instanceColors: colors, showRoleNotes: true, showTraps: true } } : {});
    fs.writeFileSync(`snapshots/out/${size}-${domain}-${seed}${mode ? '-' + mode : ''}.svg`, svgToString(svg));
    fs.writeFileSync(`snapshots/out/${size}-${domain}-${seed}.json`, JSON.stringify(diagram.answerKey.instances.map(i => [i.pattern, i.variant, Object.entries(i.roles).map(([id, r]) => `${diagram.classes.find(c => c.id === id)?.name}=${r}`)])));
  }
});
