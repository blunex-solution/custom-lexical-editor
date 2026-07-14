/**
 * 표 셀에 기본/자동 항목 삽입 후 — 사용자가 맞춰 둔 열·행 크기 유지
 */
import {
  $getTableCellNodeFromLexicalNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $isTableRowNode,
} from '@lexical/table';
import { $getNodeByKey } from 'lexical';

import {
  $syncTableColumnWidthsDom,
  $syncTableRowHeightDom,
} from './TableCellWidth';

function resolveRowHeight(rowNode, tr) {
  const storedHeight = rowNode.getHeight();
  if (storedHeight !== undefined && storedHeight > 0) {
    return storedHeight;
  }

  const fromAttr = parseFloat(tr?.getAttribute('data-pol-row-height') || '');
  if (Number.isFinite(fromAttr) && fromAttr > 0) {
    return fromAttr;
  }

  const fromStyle = parseFloat(tr?.style.height || '');
  if (Number.isFinite(fromStyle) && fromStyle > 0) {
    return fromStyle;
  }

  return null;
}

function isLockedRowHeight(tr, rowNode, resolvedHeight) {
  if (!resolvedHeight) {
    return false;
  }
  if (rowNode.getHeight() !== undefined) {
    return true;
  }
  if (!(tr instanceof HTMLTableRowElement)) {
    return false;
  }
  return (
    tr.getAttribute('data-pol-row-height-manual') === '1' ||
    Boolean(tr.getAttribute('data-pol-row-height')) ||
    Boolean(tr.style.height)
  );
}

/** @param {import('lexical').LexicalEditor} editor */
export function $preserveTableSizesForTableNode(editor, tableNode) {
  const columnCount = tableNode.getColumnCount();
  const colWidths = tableNode.getColWidths();
  if (colWidths && colWidths.length === columnCount) {
    $syncTableColumnWidthsDom(tableNode, editor, [...colWidths]);
  }

  const rowNodes = tableNode.getChildren().filter($isTableRowNode);
  rowNodes.forEach((rowNode) => {
    const tr = editor.getElementByKey(rowNode.getKey());
    const resolvedHeight = resolveRowHeight(rowNode, tr);
    if (!resolvedHeight) {
      return;
    }

    $syncTableRowHeightDom(rowNode, editor, resolvedHeight, {
      manual: isLockedRowHeight(tr, rowNode, resolvedHeight),
    });
  });
}

/** @param {import('lexical').LexicalEditor} editor */
export function $preserveTableSizesForLexicalNode(editor, lexicalNode) {
  const cell = $getTableCellNodeFromLexicalNode(lexicalNode);
  if (!cell) {
    return;
  }

  const tableNode = $getTableNodeFromLexicalNodeOrThrow(cell);
  $preserveTableSizesForTableNode(editor, tableNode);
}

/** @param {import('lexical').LexicalEditor} editor */
export function schedulePreserveTableSizesForNodeKey(editor, nodeKey) {
  if (!nodeKey) {
    return;
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if (node) {
          $preserveTableSizesForLexicalNode(editor, node);
        }
      });
    });
  });
}
