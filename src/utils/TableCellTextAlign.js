/**
 * 표 셀 글자 가로 정렬 — DOM·export HTML 동기화
 */
import { $isTableCellNode } from '@lexical/table';

import {
  $forEachTableCellInDocumentOrder,
  $getSelectedTableCells,
} from './TableCellBorder';

export const POL_TABLE_CELL_ALIGN_LEFT = 'left';
export const POL_TABLE_CELL_ALIGN_CENTER = 'center';
export const POL_TABLE_CELL_ALIGN_RIGHT = 'right';

export const POL_TABLE_CELL_TEXT_ALIGNS = [
  POL_TABLE_CELL_ALIGN_LEFT,
  POL_TABLE_CELL_ALIGN_CENTER,
  POL_TABLE_CELL_ALIGN_RIGHT,
];

const ALIGN_CLASS_PREFIX = 'pol-lex-table-cell--align-';
const ALIGN_STORES = new WeakMap();

function normalizeTextAlign(value) {
  if (value === POL_TABLE_CELL_ALIGN_CENTER || value === POL_TABLE_CELL_ALIGN_RIGHT) {
    return value;
  }
  return POL_TABLE_CELL_ALIGN_LEFT;
}

export function getPolTableCellTextAlignStore(editor) {
  if (!ALIGN_STORES.has(editor)) {
    ALIGN_STORES.set(editor, new Map());
  }
  return ALIGN_STORES.get(editor);
}

export function readTextAlignFromDom(domNode) {
  if (!(domNode instanceof HTMLElement)) return POL_TABLE_CELL_ALIGN_LEFT;

  const data = domNode.getAttribute('data-pol-text-align');
  if (POL_TABLE_CELL_TEXT_ALIGNS.includes(data)) {
    return data;
  }

  const inline = domNode.style.textAlign;
  if (inline === 'center' || inline === 'right') {
    return inline;
  }

  return POL_TABLE_CELL_ALIGN_LEFT;
}

export function applyTextAlignToElement(element, align) {
  if (!(element instanceof HTMLElement)) return;

  POL_TABLE_CELL_TEXT_ALIGNS.forEach((value) => {
    element.classList.remove(`${ALIGN_CLASS_PREFIX}${value}`);
  });

  const resolved = normalizeTextAlign(align);
  if (resolved === POL_TABLE_CELL_ALIGN_LEFT) {
    element.removeAttribute('data-pol-text-align');
    element.style.textAlign = '';
    return;
  }

  element.classList.add(`${ALIGN_CLASS_PREFIX}${resolved}`);
  element.setAttribute('data-pol-text-align', resolved);
  element.style.textAlign = resolved;
}

export function applyTextAlignInline(element, align) {
  applyTextAlignToElement(element, align);
}

export function $getTableCellTextAlign(cell, editor) {
  if (!$isTableCellNode(cell)) return POL_TABLE_CELL_ALIGN_LEFT;
  const stored = getPolTableCellTextAlignStore(editor).get(cell.getKey());
  return stored || POL_TABLE_CELL_ALIGN_LEFT;
}

export function $setTableCellTextAlign(editor, cell, align) {
  if (!$isTableCellNode(cell) || !cell.isAttached()) return;

  const key = cell.getKey();
  const store = getPolTableCellTextAlignStore(editor);
  const normalized = normalizeTextAlign(align);

  if (normalized === POL_TABLE_CELL_ALIGN_LEFT) {
    store.delete(key);
  } else {
    store.set(key, normalized);
  }

  const el = editor.getElementByKey(key);
  if (el) {
    applyTextAlignToElement(el, normalized);
  }
}

export function $applyTableCellTextAlignToSelection(editor, align, fallbackCell = null) {
  const normalized = normalizeTextAlign(align);
  let cells = $getSelectedTableCells();

  if (
    !cells.length &&
    fallbackCell &&
    $isTableCellNode(fallbackCell) &&
    fallbackCell.isAttached()
  ) {
    cells = [fallbackCell.getLatest()];
  }

  cells.forEach((cell) => {
    $setTableCellTextAlign(editor, cell, normalized);
    if (normalized === POL_TABLE_CELL_ALIGN_CENTER && $isTableCellNode(cell)) {
      cell.setVerticalAlign('middle');
      const el = editor.getElementByKey(cell.getKey());
      if (el instanceof HTMLElement) {
        el.classList.remove(
          'pol-lex-table-cell--valign-top',
          'pol-lex-table-cell--valign-middle',
          'pol-lex-table-cell--valign-bottom',
        );
        el.style.verticalAlign = 'middle';
        el.setAttribute('data-pol-vertical-align', 'middle');
        el.classList.add('pol-lex-table-cell--valign-middle');
      }
    }
  });
}

export function currentCellTextAlign(editor) {
  return editor.getEditorState().read(() => {
    const cells = $getSelectedTableCells();
    if (!cells.length) return POL_TABLE_CELL_ALIGN_LEFT;
    return $getTableCellTextAlign(cells[0], editor);
  }, { editor });
}

export function collectTableCellTextAlignList(editor) {
  const store = getPolTableCellTextAlignStore(editor);
  const list = [];
  $forEachTableCellInDocumentOrder((cell) => {
    list.push(store.get(cell.getKey()) || null);
  });
  return list;
}

export function injectTableCellTextAlignFromList(html, alignList) {
  if (!alignList.some(Boolean)) return html;

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-export-wrap">${html}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-export-wrap');
  if (!wrap) return html;

  const cells = wrap.querySelectorAll('td, th');
  let alignIndex = 0;
  cells.forEach((cell) => {
    const align = alignList[alignIndex++];
    if (align && align !== POL_TABLE_CELL_ALIGN_LEFT) {
      applyTextAlignInline(cell, align);
    }
  });

  return wrap.innerHTML;
}

export function injectTableCellTextAlignIntoHtml(editor, html) {
  const alignList = editor.getEditorState().read(
    () => collectTableCellTextAlignList(editor),
    { editor },
  );
  return injectTableCellTextAlignFromList(html, alignList);
}

export function syncTableCellTextAlignDomFromStore(editor) {
  const store = getPolTableCellTextAlignStore(editor);
  editor.getEditorState().read(() => {
    $forEachTableCellInDocumentOrder((cell) => {
      const el = editor.getElementByKey(cell.getKey());
      if (!el) return;
      applyTextAlignToElement(el, store.get(cell.getKey()));
    });
  }, { editor });
}
