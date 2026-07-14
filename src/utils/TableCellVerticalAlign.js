/**
 * 표 셀 세로 정렬 — Lexical TableCellNode verticalAlign + export HTML
 */
import { $isTableCellNode } from '@lexical/table';

import {
  $forEachTableCellInDocumentOrder,
  $getSelectedTableCells,
} from './TableCellBorder';

export const POL_TABLE_CELL_VALIGN_TOP = 'top';
export const POL_TABLE_CELL_VALIGN_MIDDLE = 'middle';
export const POL_TABLE_CELL_VALIGN_BOTTOM = 'bottom';

export const POL_TABLE_CELL_VERTICAL_ALIGNS = [
  POL_TABLE_CELL_VALIGN_TOP,
  POL_TABLE_CELL_VALIGN_MIDDLE,
  POL_TABLE_CELL_VALIGN_BOTTOM,
];

const VALIGN_CLASS_PREFIX = 'pol-lex-table-cell--valign-';

function normalizeVerticalAlign(value) {
  if (
    value === POL_TABLE_CELL_VALIGN_MIDDLE ||
    value === POL_TABLE_CELL_VALIGN_BOTTOM
  ) {
    return value;
  }
  return undefined;
}

export function readVerticalAlignFromDom(domNode) {
  if (!(domNode instanceof HTMLElement)) {
    return POL_TABLE_CELL_VALIGN_TOP;
  }

  const data = domNode.getAttribute('data-pol-vertical-align');
  if (POL_TABLE_CELL_VERTICAL_ALIGNS.includes(data)) {
    return data;
  }

  const inline = domNode.style.verticalAlign;
  if (inline === 'middle' || inline === 'bottom') {
    return inline;
  }

  return POL_TABLE_CELL_VALIGN_TOP;
}

export function applyVerticalAlignToElement(element, align) {
  if (!(element instanceof HTMLElement)) {
    return;
  }

  POL_TABLE_CELL_VERTICAL_ALIGNS.forEach((value) => {
    element.classList.remove(`${VALIGN_CLASS_PREFIX}${value}`);
  });

  const resolved = normalizeVerticalAlign(align) || POL_TABLE_CELL_VALIGN_TOP;
  if (resolved === POL_TABLE_CELL_VALIGN_TOP) {
    element.removeAttribute('data-pol-vertical-align');
    element.style.verticalAlign = '';
    return;
  }

  element.classList.add(`${VALIGN_CLASS_PREFIX}${resolved}`);
  element.setAttribute('data-pol-vertical-align', resolved);
  element.style.verticalAlign = resolved;
}

export function $getTableCellVerticalAlign(cell) {
  if (!$isTableCellNode(cell)) {
    return POL_TABLE_CELL_VALIGN_TOP;
  }
  return cell.getVerticalAlign() || POL_TABLE_CELL_VALIGN_TOP;
}

export function $setTableCellVerticalAlign(cell, align) {
  if (!$isTableCellNode(cell) || !cell.isAttached()) {
    return;
  }

  cell.setVerticalAlign(normalizeVerticalAlign(align));
}

export function $applyTableCellVerticalAlignToSelection(
  editor,
  align,
  fallbackCell = null,
) {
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
    $setTableCellVerticalAlign(cell, align);
    const el = editor.getElementByKey(cell.getKey());
    if (el instanceof HTMLElement) {
      applyVerticalAlignToElement(el, align);
    }
  });
}

export function currentCellVerticalAlign(editor) {
  return editor.getEditorState().read(() => {
    const cells = $getSelectedTableCells();
    if (!cells.length) {
      return POL_TABLE_CELL_VALIGN_TOP;
    }
    return $getTableCellVerticalAlign(cells[0]);
  }, { editor });
}

export function collectTableCellVerticalAlignList() {
  const list = [];
  $forEachTableCellInDocumentOrder((cell) => {
    const align = cell.getVerticalAlign();
    list.push(align === 'middle' || align === 'bottom' ? align : null);
  });
  return list;
}

export function injectTableCellVerticalAlignFromList(html, valignList) {
  if (!valignList.some(Boolean)) {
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
  let valignIndex = 0;
  cells.forEach((cell) => {
    const align = valignList[valignIndex++];
    if (align && align !== POL_TABLE_CELL_VALIGN_TOP) {
      applyVerticalAlignToElement(cell, align);
    }
  });

  return wrap.innerHTML;
}

/** HTML 로드 후 — 저장 HTML의 vertical-align을 Lexical·DOM에 복원 */
export function hydrateTableCellVerticalAlignFromHtml(editor, htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-valign-hydrate-wrap">${trimmed}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-valign-hydrate-wrap');
  if (!wrap) {
    return;
  }

  const sourceCells = Array.from(wrap.querySelectorAll('td, th'));
  if (!sourceCells.length) {
    return;
  }

  editor.update(() => {
    let sourceIndex = 0;
    $forEachTableCellInDocumentOrder((cell) => {
      const sourceCell = sourceCells[sourceIndex++];
      if (!(sourceCell instanceof HTMLElement)) {
        return;
      }

      const align = readVerticalAlignFromDom(sourceCell);
      if (align === POL_TABLE_CELL_VALIGN_TOP) {
        cell.setVerticalAlign(undefined);
      } else {
        cell.setVerticalAlign(align);
      }
    });
  });

  editor.getEditorState().read(() => {
    let sourceIndex = 0;
    $forEachTableCellInDocumentOrder((cell) => {
      const sourceCell = sourceCells[sourceIndex++];
      const el = editor.getElementByKey(cell.getKey());
      if (el instanceof HTMLElement && sourceCell instanceof HTMLElement) {
        applyVerticalAlignToElement(el, readVerticalAlignFromDom(sourceCell));
      }
    });
  }, { editor });
}

export function scheduleHydrateTableCellVerticalAlign(editor, htmlString) {
  requestAnimationFrame(() => {
    hydrateTableCellVerticalAlignFromHtml(editor, htmlString);
  });
}

export function syncTableCellVerticalAlignDomFromNodes(editor) {
  editor.getEditorState().read(() => {
    $forEachTableCellInDocumentOrder((cell) => {
      const el = editor.getElementByKey(cell.getKey());
      if (el instanceof HTMLElement) {
        applyVerticalAlignToElement(el, $getTableCellVerticalAlign(cell));
      }
    });
  }, { editor });
}
