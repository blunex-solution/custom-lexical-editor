/**
 * 저장 HTML → 표 셀 정렬·테두리 등 메타 복원 (WeakMap 스토어 + DOM)
 */
import {
  $forEachTableCellInDocumentOrder,
  applyBorderStyleToElement,
  getPolTableCellBorderStore,
  readBorderStyleFromDom,
} from './TableCellBorder';
import {
  applyTextAlignToElement,
  getPolTableCellTextAlignStore,
  POL_TABLE_CELL_ALIGN_LEFT,
  readTextAlignFromDom,
} from './TableCellTextAlign';
import {
  applyCellDiagonalToElement,
  getPolTableCellDiagonalStore,
  readCellDiagonalFromDom,
} from './TableCellDiagonal';

function parseSavedHtmlCells(htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return [];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-hydrate-wrap">${trimmed}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-hydrate-wrap');
  if (!wrap) {
    return [];
  }

  return Array.from(wrap.querySelectorAll('td, th'));
}

/** @param {import('lexical').LexicalEditor} editor */
export function $hydrateTableCellMetaFromSavedHtml(editor, htmlString) {
  const sourceCells = parseSavedHtmlCells(htmlString);
  const alignStore = getPolTableCellTextAlignStore(editor);
  const borderStore = getPolTableCellBorderStore(editor);
  const diagonalStore = getPolTableCellDiagonalStore(editor);

  let sourceIndex = 0;

  $forEachTableCellInDocumentOrder((cell) => {
    const key = cell.getKey();
    const sourceCell = sourceCells[sourceIndex];
    sourceIndex += 1;

    if (sourceCell instanceof HTMLElement) {
      const fromAlign = readTextAlignFromDom(sourceCell);
      if (fromAlign && fromAlign !== POL_TABLE_CELL_ALIGN_LEFT) {
        alignStore.set(key, fromAlign);
      } else {
        alignStore.delete(key);
      }

      const fromBorder = readBorderStyleFromDom(sourceCell);
      if (fromBorder) {
        borderStore.set(key, fromBorder);
      } else if (!borderStore.has(key)) {
        borderStore.delete(key);
      }

      const fromDiagonal = readCellDiagonalFromDom(sourceCell);
      if (fromDiagonal) {
        diagonalStore.set(key, true);
      } else {
        diagonalStore.delete(key);
      }
    }

    const el = editor.getElementByKey(key);
    if (el instanceof HTMLElement) {
      applyTextAlignToElement(el, alignStore.get(key));
      applyBorderStyleToElement(el, borderStore.get(key));
      applyCellDiagonalToElement(el, !!diagonalStore.get(key));
    }
  });
}

/** @param {import('lexical').LexicalEditor} editor */
export function $hydrateTableCellMetaFromDom(editor) {
  const alignStore = getPolTableCellTextAlignStore(editor);
  const borderStore = getPolTableCellBorderStore(editor);
  const diagonalStore = getPolTableCellDiagonalStore(editor);

  $forEachTableCellInDocumentOrder((cell) => {
    const key = cell.getKey();
    const el = editor.getElementByKey(key);
    if (!(el instanceof HTMLElement)) {
      return;
    }

    const fromAlign = readTextAlignFromDom(el);
    if (fromAlign && fromAlign !== POL_TABLE_CELL_ALIGN_LEFT) {
      alignStore.set(key, fromAlign);
    } else {
      alignStore.delete(key);
    }
    applyTextAlignToElement(el, alignStore.get(key));

    const fromBorder = readBorderStyleFromDom(el);
    if (fromBorder) {
      borderStore.set(key, fromBorder);
    }
    applyBorderStyleToElement(el, borderStore.get(key));

    const fromDiagonal = readCellDiagonalFromDom(el);
    if (fromDiagonal) {
      diagonalStore.set(key, true);
    } else {
      diagonalStore.delete(key);
    }
    applyCellDiagonalToElement(el, !!diagonalStore.get(key));
  });
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {string} [htmlString]
 */
export function scheduleHydrateTableCellMeta(editor, htmlString) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      editor.update(() => {
        if (htmlString?.trim()) {
          $hydrateTableCellMetaFromSavedHtml(editor, htmlString);
        } else {
          $hydrateTableCellMetaFromDom(editor);
        }
      });
    });
  });
}
