import fs from 'node:fs';
import path from 'node:path';
import { withinProject } from './project-paths.mjs';

const sectionLimit = 4000;
const totalLimit = 24000;
const markdownPath = (file) => /\.(md|markdown)$/i.test(file);
const slug = (heading) => heading.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

function markdownSections(lines) {
  const headings = [];
  let fence = null;
  let previousText = '';
  let index = 0;
  if (lines[0]?.trimEnd() === '---') {
    const end = lines.findIndex((line, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(line));
    if (end > 0 && lines.slice(1, end).some((line) => /^[\w.-]+\s*:/.test(line))) index = end + 1;
  }
  for (; index < lines.length; index++) {
    const line = lines[index];
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
      continue;
    }
    if (marker) {
      fence = marker[1];
      previousText = '';
      continue;
    }

    const atx = /^ {0,3}(#{1,6})[ \t]+(.+)$/.exec(line);
    const underline = /^ {0,3}(=+|-+)[ \t]*$/.exec(line);
    if (atx) {
      const heading = atx[2].replace(/[ \t]+#+[ \t]*$/, '').trim();
      headings.push({ heading, index, level: atx[1].length });
    } else if (underline && previousText) {
      headings.push({ heading: previousText, index: index - 1, level: underline[1][0] === '=' ? 1 : 2 });
    }
    previousText = !atx && !underline && /^ {0,3}[^\s#<>]/.test(line) ? line.trim() : '';
  }
  // The next heading at the same or shallower level closes a section.
  const stack = [];
  for (const section of headings) {
    while (stack.length && stack.at(-1).level >= section.level) stack.pop().end = section.index;
    section.end = lines.length;
    stack.push(section);
  }
  return headings;
}

function readMarkdown(root, source, documents) {
  if (path.posix.isAbsolute(source) || path.win32.isAbsolute(source) || /^[a-z][a-z0-9+.-]*:/i.test(source)
    || !markdownPath(source)) return { status: 'unsupported-source' };
  const requested = path.resolve(root, source.replaceAll('\\', '/'));
  if (!withinProject(root, requested)) return { status: 'outside-project' };

  try {
    const real = fs.realpathSync(requested);
    if (!withinProject(root, real)) return { status: 'outside-project' };
    if (documents.has(real)) return documents.get(real);
    if (!markdownPath(real) || !fs.statSync(real).isFile()) return { status: 'unsupported-source' };
    const lines = fs.readFileSync(real, 'utf8').replace(/^\uFEFF/, '').replace(/\r?\n$/, '').split(/\r?\n/);
    const file = path.relative(root, real).split(path.sep).join('/');
    const document = { status: 'loaded', file, lines, headings: markdownSections(lines) };
    documents.set(real, document);
    return document;
  } catch (error) {
    return { status: ['ENOENT', 'ENOTDIR'].includes(error.code) ? 'missing-source' : 'unreadable-source' };
  }
}

function lookup(document, locator) {
  if (document.status !== 'loaded') return { status: document.status };
  const { file, headings } = document;
  const anchor = /^#(\S+)$/.exec(locator.trim());
  const title = locator.replace(/^\s*#{1,6}\s+/, '').trim();
  const matches = headings.filter((section) => anchor ? slug(section.heading) === anchor[1] : section.heading === title);
  if (!matches.length) return { status: 'missing-locator', file };
  if (matches.length > 1) return {
    status: 'ambiguous-locator', file,
    candidates: matches.map(({ heading, index }) => ({ heading, line: index + 1 })),
  };
  return { status: 'resolved', file, section: matches[0] };
}

/** Resolve local Markdown evidence attached to a selection, keeping each original citation. */
export function resolveEvidence(projectRoot, { nodes, assertions }) {
  const root = fs.realpathSync(projectRoot);
  if (!fs.statSync(root).isDirectory()) throw new Error('Evidence project root must be a directory');
  const documents = new Map();
  const sources = new Map();
  const lookups = new Map();
  const sections = new Map();
  const unresolved = new Map();
  let remaining = totalLimit;
  for (const [type, records] of [['node', nodes], ['assertion', assertions]]) {
    for (const { id, evidence = [] } of records) {
      for (const [evidenceIndex, { source, locator }] of evidence.entries()) {
        if (!sources.has(source)) sources.set(source, readMarkdown(root, source, documents));
        const document = sources.get(source);
        const key = JSON.stringify([source, locator]);
        if (!lookups.has(key)) lookups.set(key, lookup(document, locator));
        const { section, ...result } = lookups.get(key);
        const reference = { type, id, evidenceIndex, source, locator };
        if (!section) {
          if (!unresolved.has(key)) unresolved.set(key, { ...result, references: [] });
          unresolved.get(key).references.push(reference);
          continue;
        }

        const sectionKey = JSON.stringify([result.file, section.index]);
        if (!sections.has(sectionKey)) {
          const content = document.lines.slice(section.index, section.end).join('\n');
          const excerpt = content.slice(0, Math.min(sectionLimit, remaining));
          const text = excerpt.length < content.length ? excerpt.replace(/[\uD800-\uDBFF]$/, '') : excerpt;
          remaining -= text.length;
          sections.set(sectionKey, {
            ...result, heading: section.heading, startLine: section.index + 1, endLine: section.end,
            text, truncated: text.length < content.length, references: [],
          });
        }
        sections.get(sectionKey).references.push(reference);
      }
    }
  }
  return { sections: [...sections.values()], unresolved: [...unresolved.values()] };
}
