/**
 * 표 셀 테두리 스타일 — 에디터 스토어 + DOM 동기화 (노드 replace 없음)
 */
import { $isTableCellNode } from '@lexical/table';
import { $generateHtmlFromNodes } from '@lexical/html';
import { $getRoot, $isElementNode } from 'lexical';

import {
  applyTableSizesToExportHtml,
  collectTableSizeSnapshots,
  syncTableColWidthsFromDomToLexical,
  syncTableRowHeightsFromDomToLexical,
  $getSelectedTableCells,
} from './TableCellWidth';
import {
  applyTableExpandableToExportHtml,
  collectTableExpandableSnapshots,
  syncTableExpandableFromDomToLexical,
  $hydrateTableExpandableFromSavedHtml,
} from './TableExpandable';
import {
  injectLexicalTextStylesIntoExportHtml,
  syncInlineTextStylesFromDomToLexical,
} from './InlineTextStyleSync';
import { POL_BACKGROUND_UPDATE_OPTIONS } from './EditorScrollGuard';
import { syncApprovalLineSizesFromDomToLexical } from './TemplateApprovalLineDomSync';
import {
  $hydrateTableCellMetaFromDom,
} from './TableCellMetaHydrate';
import {
  collectTableCellBackgroundList,
  injectTableCellBackgroundFromList,
} from './TableCellBackground';
import {
  collectTableCellTextAlignList,
  injectTableCellTextAlignFromList,
} from './TableCellTextAlign';
import {
  collectTableCellVerticalAlignList,
  injectTableCellVerticalAlignFromList,
} from './TableCellVerticalAlign';
import {
  collectTableCellDiagonalList,
  injectTableCellDiagonalFromList,
  syncTableCellDiagonalDomFromStore,
} from './TableCellDiagonal';

export const POL_TABLE_BORDER_SOLID = 'solid';
export const POL_TABLE_BORDER_DASHED = 'dashed';
export const POL_TABLE_BORDER_NONE = 'none';

export const POL_TABLE_BORDER_STYLES = [
  POL_TABLE_BORDER_SOLID,
  POL_TABLE_BORDER_DASHED,
  POL_TABLE_BORDER_NONE,
];

const BORDER_CLASS_PREFIX = 'pol-lex-table-cell--border-';
const BORDER_STORES = new WeakMap();

function normalizeBorderStyle(value) {
  if (value === POL_TABLE_BORDER_DASHED || value === POL_TABLE_BORDER_NONE) {
    return value;
  }
  return undefined;
}

export function getPolTableCellBorderStore(editor) {
  if (!BORDER_STORES.has(editor)) {
    BORDER_STORES.set(editor, new Map());
  }
  return BORDER_STORES.get(editor);
}

export function readBorderStyleFromDom(domNode) {
  if (!(domNode instanceof HTMLElement)) return undefined;

  const data = domNode.getAttribute('data-pol-border-style');
  if (POL_TABLE_BORDER_STYLES.includes(data)) {
    return data === POL_TABLE_BORDER_SOLID ? undefined : data;
  }

  const border = domNode.style.border || '';
  const borderStyle = domNode.style.borderStyle || '';
  if (
    border.includes('none') ||
    borderStyle === 'none' ||
    domNode.style.borderColor === 'transparent' ||
    border.includes('transparent')
  ) {
    return POL_TABLE_BORDER_NONE;
  }
  if (borderStyle === 'dashed' || border.includes('dashed')) {
    return POL_TABLE_BORDER_DASHED;
  }
  return undefined;
}

export function applyBorderStyleToElement(element, borderStyle) {
  if (!(element instanceof HTMLElement)) return;

  POL_TABLE_BORDER_STYLES.forEach((style) => {
    element.classList.remove(`${BORDER_CLASS_PREFIX}${style}`);
  });

  const resolved = borderStyle || POL_TABLE_BORDER_SOLID;
  element.classList.add(`${BORDER_CLASS_PREFIX}${resolved}`);
  element.setAttribute('data-pol-border-style', resolved);
}

export function applyBorderStyleInline(element, borderStyle) {
  if (!(element instanceof HTMLElement)) return;

  const resolved = borderStyle || POL_TABLE_BORDER_SOLID;
  element.setAttribute('data-pol-border-style', resolved);

  switch (resolved) {
    case POL_TABLE_BORDER_DASHED:
      element.style.border = '1px dashed #bbb';
      break;
    case POL_TABLE_BORDER_NONE:
      element.style.border = '1px solid transparent';
      break;
    default:
      element.style.border = '1px solid #bbb';
      break;
  }
}

export function $forEachTableCellInDocumentOrder(callback) {
  const root = $getRoot();
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;
    if ($isTableCellNode(node)) {
      callback(node);
    }
    if ($isElementNode(node)) {
      const children = node.getChildren();
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push(children[i]);
      }
    }
  }
}

function injectTableBorderStylesIntoHtml(editor, html) {
  const store = getPolTableCellBorderStore(editor);
  if (!store.size) return html;

  const borderList = [];
  $forEachTableCellInDocumentOrder((cell) => {
    borderList.push(store.get(cell.getKey()));
  });

  if (!borderList.some(Boolean)) return html;

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-export-wrap">${html}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-export-wrap');
  if (!wrap) return html;

  const cells = wrap.querySelectorAll('td, th');
  let borderIndex = 0;
  cells.forEach((cell) => {
    const style = borderList[borderIndex++];
    if (style) {
      applyBorderStyleInline(cell, style);
    }
  });

  return wrap.innerHTML;
}

/** HTML 저장·인쇄용 — 표 크기·테두리 스타일을 export HTML에 반영 */
export function generatePolHtmlFromNodes(editor) {
  const html = editor.getEditorState().read(() => {
    const sizeSnapshots = collectTableSizeSnapshots(editor);
    const expandableSnapshots = collectTableExpandableSnapshots(editor);
    let nextHtml = $generateHtmlFromNodes(editor, null);
    nextHtml = applyTableSizesToExportHtml(nextHtml, sizeSnapshots);
    nextHtml = applyTableExpandableToExportHtml(nextHtml, expandableSnapshots);
    nextHtml = injectTableBorderStylesIntoHtml(editor, nextHtml);
    nextHtml = injectTableCellBackgroundFromList(nextHtml, collectTableCellBackgroundList());
    nextHtml = injectTableCellTextAlignFromList(nextHtml, collectTableCellTextAlignList(editor));
    nextHtml = injectTableCellVerticalAlignFromList(nextHtml, collectTableCellVerticalAlignList());
    return injectTableCellDiagonalFromList(nextHtml, collectTableCellDiagonalList(editor));
  }, { editor });
  return injectLexicalTextStylesIntoExportHtml(editor, html);
}

/** export 직전 DOM→Lexical 동기화 후 HTML 생성 */
export function exportPolHtmlFromEditor(editor) {
  syncInlineTextStylesFromDomToLexical(editor);
  syncTableColWidthsFromDomToLexical(editor);
  syncTableRowHeightsFromDomToLexical(editor);
  syncTableExpandableFromDomToLexical(editor);
  syncApprovalLineSizesFromDomToLexical(editor);
  syncTableCellDiagonalDomFromStore(editor);
  editor.update(() => {
    $hydrateTableCellMetaFromDom(editor);
  }, POL_BACKGROUND_UPDATE_OPTIONS);
  return generatePolHtmlFromNodes(editor);
}

export { $getSelectedTableCells } from './TableCellWidth';

export function $getTableCellBorderStyle(cell, editor) {
  if (!$isTableCellNode(cell)) return POL_TABLE_BORDER_SOLID;
  const stored = getPolTableCellBorderStore(editor).get(cell.getKey());
  return stored || POL_TABLE_BORDER_SOLID;
}

export function $setTableCellBorderStyle(editor, cell, borderStyle) {
  if (!$isTableCellNode(cell) || !cell.isAttached()) return;

  const key = cell.getKey();
  const store = getPolTableCellBorderStore(editor);
  const normalized = normalizeBorderStyle(borderStyle);

  if (normalized) {
    store.set(key, normalized);
  } else {
    store.delete(key);
  }

  const el = editor.getElementByKey(key);
  if (el) {
    applyBorderStyleToElement(el, normalized);
  }
}

export function $applyTableCellBorderStyleToSelection(editor, borderStyle) {
  const cells = $getSelectedTableCells();
  cells.forEach((cell) => {
    $setTableCellBorderStyle(editor, cell, borderStyle);
  });
}

export function currentCellBorderStyle(editor) {
  return editor.getEditorState().read(() => {
    const cells = $getSelectedTableCells();
    if (!cells.length) return POL_TABLE_BORDER_SOLID;
    return $getTableCellBorderStyle(cells[0], editor);
  }, { editor });
}

export function syncTableCellBorderDomFromStore(editor) {
  const store = getPolTableCellBorderStore(editor);
  editor.getEditorState().read(() => {
    $forEachTableCellInDocumentOrder((cell) => {
      const el = editor.getElementByKey(cell.getKey());
      if (!el) return;
      applyBorderStyleToElement(el, store.get(cell.getKey()));
    });
  }, { editor });
}
