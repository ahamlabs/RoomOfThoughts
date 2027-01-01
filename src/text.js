// Plain text and Markdown views of finished pages.
import { textOf } from './engine.js';
import { MODES } from './modes.js';

export const toTxt = pages => pages.map(textOf).join('\n\n\f\n').replace(/\f\n/g, '- - -\n\n') + '\n';

export function toMarkdown(pages) {
  return pages.map((p, i) => {
    const name = p.title || `${MODES[p.mode].name} ${i + 1}`;
    const body = textOf(p);
    // Verse, scripts and letters keep their exact spacing; prose is unwrapped into paragraphs.
    const fixed = ['poem', 'script', 'letter'].includes(p.mode) || p.size === 'envelope';
    const md = fixed ? '```text\n' + body + '\n```'
      : body.split(/\n{2,}|\n(?= {3,})/).map(s => s.replace(/([^\s-])-\n\s*(?=[a-z])/g, '$1').replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).join('\n\n');
    return `## ${name}\n\n${md}`;
  }).join('\n\n---\n\n') + '\n';
}
