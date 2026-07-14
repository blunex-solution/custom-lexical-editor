/**
 * 표 셀 안에 중첩 표 삽입 (Lexical TablePlugin hasNestedTables)
 */
import {
  $getTableCellNodeFromLexicalNode,
  INSERT_TABLE_COMMAND,
} from '@lexical/table';
import { $getSelection, $isRangeSelection } from 'lexical';

/** @param {import('lexical').LexicalEditor} editor */
export function $readSelectionInTableCell(editor) {
  let cell = null;
  editor.getEditorState().read(
    () => {
      const sel = $getSelection();
      if (!$isRangeSelection(sel)) return;
      cell = $getTableCellNodeFromLexicalNode(sel.anchor.getNode());
    },
    { editor }
  );
  return cell;
}

/** @param {import('lexical').LexicalEditor} editor */
export function isSelectionInTableCell(editor) {
  return $readSelectionInTableCell(editor) !== null;
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {number} rows
 * @param {number} cols
 * @returns {boolean}
 */
export function insertNestedTable(editor, rows = 3, cols = 3) {
  if (!isSelectionInTableCell(editor)) {
    window.alert('표 셀 안을 클릭한 뒤 삽입해 주세요.');
    return false;
  }
  editor.dispatchCommand(INSERT_TABLE_COMMAND, {
    columns: String(cols),
    rows: String(rows),
    includeHeaders: true,
  });
  return true;
}

/** @param {import('lexical').LexicalEditor} editor */
export function promptInsertNestedTable(editor) {
  if (!isSelectionInTableCell(editor)) {
    window.alert('표 셀 안을 클릭한 뒤 삽입해 주세요.');
    return false;
  }
  const r = window.prompt('셀 안 표 — 행 수 (1–10)', '3');
  if (r === null) return false;
  const c = window.prompt('셀 안 표 — 열 수 (1–10)', '3');
  if (c === null) return false;
  const rows = Math.min(10, Math.max(1, parseInt(r, 10) || 3));
  const cols = Math.min(10, Math.max(1, parseInt(c, 10) || 3));
  return insertNestedTable(editor, rows, cols);
}
