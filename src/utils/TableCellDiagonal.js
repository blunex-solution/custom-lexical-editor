/**
 * 표 셀 대각선 — WeakMap 스토어 + DOM 동기화
 */
import { $isTableCellNode } from '@lexical/table';

import { $forEachTableCellInDocumentOrder, $getSelectedTableCells } from './TableCellBorder';

export const POL_TABLE_CELL_DIAGONAL_CLASS = 'pol-form-cell-diagonal';
export const POL_TABLE_CELL_DIAGONAL_ATTR = 'data-pol-cell-diagonal';

const DIAGONAL_STORES = new WeakMap();

export function getPolTableCellDiagonalStore(editor) {
  if (!DIAGONAL_STORES.has(editor)) {
    DIAGONAL_STORES.set(editor, new Map());
  }
  return DIAGONAL_STORES.get(editor);
}

export function readCellDiagonalFromDom(domNode) {
  if (!(domNode instanceof HTMLElement)) {
    return false;
  }

  const attr = domNode.getAttribute(POL_TABLE_CELL_DIAGONAL_ATTR);
  if (attr === '1' || attr === 'true') {
    return true;
  }

  return domNode.classList.contains(POL_TABLE_CELL_DIAGONAL_CLASS);
}

export function applyCellDiagonalToElement(element, enabled) {
  if (!(element instanceof HTMLElement)) {
    return;
  }

  if (enabled) {
    element.classList.add(POL_TABLE_CELL_DIAGONAL_CLASS);
    element.setAttribute(POL_TABLE_CELL_DIAGONAL_ATTR, '1');
    return;
  }

  element.classList.remove(POL_TABLE_CELL_DIAGONAL_CLASS);
  element.removeAttribute(POL_TABLE_CELL_DIAGONAL_ATTR);
  element.style.backgroundImage = '';
}

function resolveTargetCells(fallbackCell = null) {
  let cells = $getSelectedTableCells();

  if (
    !cells.length &&
    fallbackCell &&
    $isTableCellNode(fallbackCell) &&
    fallbackCell.isAttached()
  ) {
    cells = [fallbackCell.getLatest()];
  }

  return cells;
}

export function getCellDiagonalEnabledForCell(cell, editor) {
  if (!$isTableCellNode(cell)) {
    return false;
  }

  const key = cell.getKey();
  const store = getPolTableCellDiagonalStore(editor);

  if (store.has(key)) {
    return !!store.get(key);
  }

  const el = editor.getElementByKey(key);
  return readCellDiagonalFromDom(el);
}

export function $getTableCellDiagonalEnabled(cell, editor) {
  return getCellDiagonalEnabledForCell(cell, editor);
}

function syncCellDiagonalDom(editor, cell, enabled) {
  const el = editor.getElementByKey(cell.getKey());
  if (el) {
    applyCellDiagonalToElement(el, enabled);
  }
}

export function $setTableCellDiagonal(editor, cell, enabled) {
  if (!$isTableCellNode(cell) || !cell.isAttached()) {
    return;
  }

  const key = cell.getKey();
  const store = getPolTableCellDiagonalStore(editor);

  if (enabled) {
    store.set(key, true);
  } else {
    store.delete(key);
  }

  syncCellDiagonalDom(editor, cell, enabled);
}

export function $applyTableCellDiagonalToSelection(editor, enabled, fallbackCell = null) {
  resolveTargetCells(fallbackCell).forEach((cell) => {
    $setTableCellDiagonal(editor, cell, enabled);
  });
}

export function $toggleTableCellDiagonalSelection(editor, fallbackCell = null) {
  const cells = resolveTargetCells(fallbackCell);
  if (!cells.length) {
    return false;
  }

  const nextEnabled = !getCellDiagonalEnabledForCell(cells[0], editor);
  cells.forEach((cell) => {
    $setTableCellDiagonal(editor, cell, nextEnabled);
  });
  return nextEnabled;
}

export function currentCellDiagonalEnabled(editor, fallbackCell = null) {
  return editor.getEditorState().read(() => {
    const cells = resolveTargetCells(fallbackCell);
    if (!cells.length) {
      return false;
    }
    return getCellDiagonalEnabledForCell(cells[0], editor);
  }, { editor });
}

export function collectTableCellDiagonalList(editor) {
  const store = getPolTableCellDiagonalStore(editor);
  const list = [];
  $forEachTableCellInDocumentOrder((cell) => {
    list.push(getCellDiagonalEnabledForCell(cell, editor));
  });
  return list;
}

export function injectTableCellDiagonalFromList(html, diagonalList) {
  if (!diagonalList.length) {
    return html;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-export-wrap">${html}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-export-wrap');
  if (!wrap) {
    return html;
  }

  const cells = wrap.querySelectorAll('td, th');
  let index = 0;
  cells.forEach((cell) => {
    applyCellDiagonalToElement(cell, !!diagonalList[index++]);
  });

  return wrap.innerHTML;
}

export function injectTableCellDiagonalIntoHtml(editor, html) {
  const list = collectTableCellDiagonalList(editor);
  return injectTableCellDiagonalFromList(html, list);
}

/** Lexical DOM 재렌더 후에도 스토어 기준으로 대각선 유지/제거 */
export function syncTableCellDiagonalDomFromStore(editor) {
  const store = getPolTableCellDiagonalStore(editor);
  editor.getEditorState().read(() => {
    $forEachTableCellInDocumentOrder((cell) => {
      syncCellDiagonalDom(editor, cell, !!store.get(cell.getKey()));
    });
  }, { editor });
}
