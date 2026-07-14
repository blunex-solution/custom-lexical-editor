/**
 * inline text style — DOM ↔ Lexical TextNode 동기화 (저장·로드)
 */
import { $getRoot, $isElementNode, $isTextNode } from 'lexical';

import { POL_BACKGROUND_UPDATE_OPTIONS } from './EditorScrollGuard';

const DEFAULT_TEXT_COLORS = new Set([
  'rgb(0, 0, 0)',
  'rgb(17, 17, 17)',
  'rgb(33, 37, 41)',
  'rgb(51, 51, 51)',
  '#000000',
  '#111827',
  '#333333',
  '#333',
]);

function walkTextNodes(node, callback) {
  if ($isTextNode(node)) {
    callback(node);
    return;
  }
  if (!$isElementNode(node)) {
    return;
  }
  for (const child of node.getChildren()) {
    walkTextNodes(child, callback);
  }
}

function parseStyleMap(styleString) {
  /** @type {Map<string, string>} */
  const map = new Map();
  String(styleString || '')
    .split(';')
    .forEach((part) => {
      const index = part.indexOf(':');
      if (index === -1) {
        return;
      }
      const key = part.slice(0, index).trim().toLowerCase();
      const value = part.slice(index + 1).trim();
      if (key && value) {
        map.set(key, value);
      }
    });
  return map;
}

function serializeStyleMap(map) {
  return Array.from(map.entries())
    .map(([key, value]) => `${key}: ${value}`)
    .join('; ');
}

/** Lexical에 이미 있는 style이 DOM style보다 우선 */
function mergeStyles(lexicalStyle, domStyle) {
  const merged = parseStyleMap(domStyle);
  parseStyleMap(lexicalStyle).forEach((value, key) => {
    merged.set(key, value);
  });
  return serializeStyleMap(merged);
}

function isDefaultTextColor(color) {
  if (!color) {
    return true;
  }
  return DEFAULT_TEXT_COLORS.has(String(color).trim().toLowerCase());
}

function readEffectiveInlineStyle(domNode) {
  if (!(domNode instanceof HTMLElement)) {
    return '';
  }

  const ownStyle = domNode.getAttribute('style')?.trim();
  if (ownStyle) {
    return ownStyle;
  }

  const styledAncestor = domNode.closest('span[style]');
  if (styledAncestor instanceof HTMLElement) {
    return styledAncestor.getAttribute('style')?.trim() || '';
  }

  return '';
}

function readLiveTextNodeStyle(editor, textNode) {
  const lexicalStyle = textNode.getStyle()?.trim() || '';
  const dom = editor.getElementByKey(textNode.getKey());
  if (!(dom instanceof HTMLElement)) {
    return lexicalStyle;
  }

  let domStyle = dom.getAttribute('style')?.trim() || '';
  const styledAncestor = dom.closest('span[style]');
  if (styledAncestor instanceof HTMLElement) {
    domStyle = mergeStyles(domStyle, styledAncestor.getAttribute('style') || '');
  }

  if (typeof window !== 'undefined' && !parseStyleMap(mergeStyles(lexicalStyle, domStyle)).has('color')) {
    const computedColor = window.getComputedStyle(dom).color;
    if (!isDefaultTextColor(computedColor)) {
      domStyle = mergeStyles(domStyle, `color: ${computedColor}`);
    }
  }

  return mergeStyles(lexicalStyle, domStyle);
}

function hasMeaningfulInlineStyle(style) {
  const map = parseStyleMap(style);
  if (map.has('color')) {
    return !isDefaultTextColor(map.get('color'));
  }
  return map.size > 0;
}

function collectExportTextStyleEntries(editor) {
  /** @type {Array<{ text: string, style: string }>} */
  const entries = [];

  editor.getEditorState().read(() => {
    walkTextNodes($getRoot(), (textNode) => {
      const text = textNode.getTextContent();
      if (!text) {
        return;
      }
      const lexicalStyle = textNode.getStyle()?.trim() || '';
      const style = lexicalStyle || readLiveTextNodeStyle(editor, textNode);
      if (!style?.trim()) {
        return;
      }
      entries.push({ text, style });
    });
  }, { editor });

  return entries;
}

function applyTextStyleEntriesToHtml(html, entries) {
  if (!entries.length) {
    return html;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-inline-style-export-wrap">${html}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-inline-style-export-wrap');
  if (!wrap) {
    return html;
  }

  let entryIndex = 0;
  const walker = doc.createTreeWalker(wrap, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();

  while (current && entryIndex < entries.length) {
    const text = current.textContent || '';
    if (!text) {
      current = walker.nextNode();
      continue;
    }

    if (entries[entryIndex].text !== text) {
      current = walker.nextNode();
      continue;
    }

    const { style } = entries[entryIndex];
    const parent = current.parentElement;
    if (parent instanceof HTMLElement) {
      if (parent.tagName === 'SPAN') {
        parent.setAttribute('style', mergeStyles(style, parent.getAttribute('style') || ''));
      } else {
        const span = doc.createElement('span');
        span.setAttribute('style', style);
        parent.insertBefore(span, current);
        span.appendChild(current);
      }
    }

    entryIndex += 1;
    current = walker.nextNode();
  }

  return wrap.innerHTML;
}

/** export HTML에 글자색 등 inline style을 확실히 반영 */
export function injectLexicalTextStylesIntoExportHtml(editor, html) {
  const entries = collectExportTextStyleEntries(editor);
  return applyTextStyleEntriesToHtml(html, entries);
}

/** export 직전 — 화면 DOM의 inline style을 Lexical TextNode에 반영 */
export function syncInlineTextStylesFromDomToLexical(editor) {
  editor.update(() => {
    const root = $getRoot();
    walkTextNodes(root, (textNode) => {
      const merged = readLiveTextNodeStyle(editor, textNode);
      if (!merged) {
        return;
      }
      const lexicalStyle = textNode.getStyle() || '';
      if (merged !== lexicalStyle) {
        textNode.setStyle(merged);
      }
    });
  }, POL_BACKGROUND_UPDATE_OPTIONS);
}

function collectStyledTextEntriesFromHtml(htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return [];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-inline-style-wrap">${trimmed}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-inline-style-wrap');
  if (!wrap) {
    return [];
  }

  const entries = [];
  const walker = doc.createTreeWalker(wrap, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    const text = current.textContent || '';
    if (text.length > 0) {
      const parent = current.parentElement;
      const style =
        parent instanceof HTMLElement ? readEffectiveInlineStyle(parent) : '';
      if (style && hasMeaningfulInlineStyle(style)) {
        entries.push({ text, style });
      }
    }
    current = walker.nextNode();
  }
  return entries;
}

/** HTML 로드 후 — 저장 HTML의 inline style을 Lexical TextNode에 복원 */
export function hydrateInlineTextStylesFromHtml(editor, htmlString) {
  const entries = collectStyledTextEntriesFromHtml(htmlString);
  if (!entries.length) {
    return;
  }

  editor.update(() => {
    const textNodes = [];
    walkTextNodes($getRoot(), (textNode) => {
      if (textNode.getTextContent()) {
        textNodes.push(textNode);
      }
    });

    let entryIndex = 0;
    for (const textNode of textNodes) {
      const content = textNode.getTextContent();
      if (!content || entryIndex >= entries.length) {
        if (entryIndex >= entries.length) {
          break;
        }
        continue;
      }

      if (entries[entryIndex].text !== content) {
        continue;
      }

      const entry = entries[entryIndex];
      if (entry.style && entry.style !== (textNode.getStyle() || '')) {
        textNode.setStyle(entry.style);
      }
      entryIndex += 1;
    }
  }, POL_BACKGROUND_UPDATE_OPTIONS);
}

/** @param {import('lexical').LexicalEditor} editor */
export function scheduleHydrateInlineTextStyles(editor, htmlString) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      hydrateInlineTextStylesFromHtml(editor, htmlString);
    });
  });
}
