/**
 * 표 셀 삭제 — Lexical은 행마다 칸 수를 맞추므로
 * 1) 왼쪽/위 인접 셀에 병합(colspan/rowspan) 후 제거 → 모서리 비움(양식 레이아웃)
 * 2) 불가 시 내용 비우고 점선 «삭제» 표시
 */
import {
  $computeTableMapSkipCellCheck,
  $getTableNodeFromLexicalNodeOrThrow,
  $isTableCellNode,
} from '@lexical/table';
import { $createParagraphNode } from 'lexical';

import { $getSelectedTableCells } from './TableCellWidth';

/** TableCellNode backgroundColor 마커 (DOM 클래스 동기화용) */
export const POL_CELL_DELETED_BG = 'pol-cell-deleted';

export function $isPolCellDeleted(cell) {
  return $isTableCellNode(cell) && cell.getBackgroundColor() === POL_CELL_DELETED_BG;
}

function getSelectedTableCells() {
  return $getSelectedTableCells();
}

function findCellPosition(gridMap, cell) {
  for (let r = 0; r < gridMap.length; r++) {
    for (let c = 0; c < gridMap[r].length; c++) {
      if (gridMap[r][c]?.cell === cell) {
        return { r, c };
      }
    }
  }
  return null;
}

function markCellDeleted(cell) {
  const children = cell.getChildren();
  children.forEach((child) => child.remove());
  cell.append($createParagraphNode());
  cell.setBackgroundColor(POL_CELL_DELETED_BG);
}

function tryAbsorbAndRemove(cell, gridMap, pos) {
  const { r, c } = pos;
  const colSpan = cell.getColSpan();
  const rowSpan = cell.getRowSpan();

  const leftEntry = c > 0 ? gridMap[r][c - 1] : null;
  const leftCell = leftEntry?.cell;
  if (
    leftCell &&
    leftCell !== cell &&
    !$isPolCellDeleted(leftCell) &&
    leftEntry.startColumn + leftCell.getColSpan() - 1 === c - 1 &&
    leftCell.getRowSpan() === rowSpan
  ) {
    leftCell.setColSpan(leftCell.getColSpan() + colSpan);
    cell.remove();
    return true;
  }

  const topEntry = r > 0 ? gridMap[r - 1][c] : null;
  const topCell = topEntry?.cell;
  if (
    topCell &&
    topCell !== cell &&
    !$isPolCellDeleted(topCell) &&
    topEntry.startRow + topCell.getRowSpan() - 1 === r - 1 &&
    topCell.getColSpan() === colSpan
  ) {
    topCell.setRowSpan(topCell.getRowSpan() + rowSpan);
    cell.remove();
    return true;
  }

  return false;
}

/** @param {import('lexical').LexicalEditor} editor */
export function deleteTableCellsAtSelection(editor) {
  editor.update(() => {
    let pending = getSelectedTableCells().filter((c) => c.isAttached());
    if (!pending.length) return;

    const tableNode = $getTableNodeFromLexicalNodeOrThrow(pending[0]);
    const maxPasses = pending.length + gridSafetyLimit(tableNode);
    let passes = 0;

    while (pending.length > 0 && passes < maxPasses) {
      passes += 1;
      const [gridMap] = $computeTableMapSkipCellCheck(tableNode, null, null);
      const cell = pending.find((c) => c.isAttached());
      if (!cell) break;

      const pos = findCellPosition(gridMap, cell);
      if (!pos) {
        pending = pending.filter((c) => c !== cell);
        continue;
      }

      if ($isPolCellDeleted(cell)) {
        pending = pending.filter((c) => c !== cell);
        continue;
      }

      if (tryAbsorbAndRemove(cell, gridMap, pos)) {
        pending = pending.filter((c) => c !== cell);
        continue;
      }

      markCellDeleted(cell);
      pending = pending.filter((c) => c !== cell);
    }
  });
}

function gridSafetyLimit(tableNode) {
  try {
    const rows = tableNode.getChildrenSize();
    const cols = tableNode.getColumnCount();
    return rows * cols + 4;
  } catch {
    return 64;
  }
}
