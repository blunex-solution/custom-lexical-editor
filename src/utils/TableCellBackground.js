/**
 * 표 셀 배경색 — Lexical TableCellNode + export HTML 동기화
 */
import { $isTableCellNode, $getTableCellNodeFromLexicalNode } from '@lexical/table';

import { POL_CELL_DELETED_BG } from './TableCellDelete';
import {
  $forEachTableCellInDocumentOrder,
  $getSelectedTableCells,
} from './TableCellBorder';

export function normalizeTableCellBackgroundColor(value) {
  if (value == null || value === '' || value === POL_CELL_DELETED_BG) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed || null;
}

export function $applyTableCellBackgroundToSelection(editor, value, fallbackCell = null) {
  const normalized = normalizeTableCellBackgroundColor(value);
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
    if (!cell.isAttached() || cell.getBackgroundColor() === POL_CELL_DELETED_BG) {
      return;
    }
    cell.setBackgroundColor(normalized);
  });
}

export function currentCellBackgroundColor(editor) {
  return editor.getEditorState().read(() => {
    const cells = $getSelectedTableCells();
    if (!cells.length) return null;
    const bg = cells[0].getBackgroundColor();
    if (bg === POL_CELL_DELETED_BG) return null;
    return bg;
  }, { editor });
}

/** Range 또는 TableSelection이 표 셀 안인지 */
export function isEditorSelectionInTable(editor) {
  return editor.getEditorState().read(() => {
    return $getSelectedTableCells().length > 0;
  }, { editor });
}

export function collectTableCellBackgroundList() {
  const list = [];
  $forEachTableCellInDocumentOrder((cell) => {
    const bg = cell.getBackgroundColor();
    list.push(bg && bg !== POL_CELL_DELETED_BG ? bg : null);
  });
  return list;
}

export function injectTableCellBackgroundFromList(html, bgList) {
  if (!bgList.some(Boolean)) return html;

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-export-wrap">${html}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-export-wrap');
  if (!wrap) return html;

  const cells = wrap.querySelectorAll('td, th');
  let bgIndex = 0;
  cells.forEach((cell) => {
    const bg = bgList[bgIndex++];
    if (bg) {
      cell.style.backgroundColor = bg;
    }
  });

  return wrap.innerHTML;
}

export function injectTableCellBackgroundIntoHtml(editor, html) {
  const bgList = editor.getEditorState().read(collectTableCellBackgroundList, { editor });
  return injectTableCellBackgroundFromList(html, bgList);
}
