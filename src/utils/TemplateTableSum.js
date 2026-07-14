import { $findMatchingParent } from '@lexical/utils';
import {
  $getTableCellNodeFromLexicalNode,
  $isTableCellNode,
  $isTableNode,
  $isTableRowNode,
} from '@lexical/table';
import { $getRoot, $isElementNode } from 'lexical';

import {
  FormatNumberDisplay,
  IsSummableTemplateInputFieldType,
  ParseNumericTemplateFieldValue,
  ParseNumberRawInput,
} from './TemplateNumberField';
import { $isTemplateInputFieldNode } from '../nodes/TemplateInputFieldNode';

export const TABLE_SUM_UPDATE_TAG = 'table-sum-update';

/** @param {import('@lexical/table').TableCellNode} cell */
function $getLogicalColumnIndex(cell) {
  const row = cell.getParent();
  if (!$isTableRowNode(row)) {
    return -1;
  }
  let col = 0;
  for (const sibling of row.getChildren()) {
    if (!$isTableCellNode(sibling)) {
      continue;
    }
    if (sibling.getKey() === cell.getKey()) {
      return col;
    }
    col += sibling.getColSpan() || 1;
  }
  return -1;
}

/** @param {import('@lexical/table').TableRowNode} row @param {number} targetCol */
function $getCellAtLogicalColumn(row, targetCol) {
  let col = 0;
  for (const cell of row.getChildren()) {
    if (!$isTableCellNode(cell)) {
      continue;
    }
    const span = cell.getColSpan() || 1;
    if (targetCol >= col && targetCol < col + span) {
      return cell;
    }
    col += span;
  }
  return null;
}

/** @param {import('lexical').LexicalNode} rootNode */
function $sumNumericFieldsInSubtree(rootNode) {
  let total = 0;
  const stack = [rootNode];

  while (stack.length) {
    const node = stack.pop();
    if (!node) {
      continue;
    }
    if ($isTemplateInputFieldNode(node)) {
      const fieldType = node.getFieldType();
      if (IsSummableTemplateInputFieldType(fieldType)) {
        total += ParseNumericTemplateFieldValue(fieldType, node.getValue());
      }
    }
    if ($isElementNode(node)) {
      stack.push(...node.getChildren());
    }
  }

  return total;
}

/** @param {import('../nodes/TemplateInputFieldNode').TemplateInputFieldNode} sumNode */
export function $calculateTableColumnSumForSumField(sumNode) {
  const sumCell =
    $findMatchingParent(sumNode, $isTableCellNode) ||
    $getTableCellNodeFromLexicalNode(sumNode);
  if (!$isTableCellNode(sumCell)) {
    return 0;
  }

  const targetCol = $getLogicalColumnIndex(sumCell);
  if (targetCol < 0) {
    return 0;
  }

  const sumRow = sumCell.getParent();
  if (!$isTableRowNode(sumRow)) {
    return 0;
  }

  const table = $findMatchingParent(sumCell, $isTableNode);
  if (!table) {
    return 0;
  }

  let total = 0;
  for (const row of table.getChildren()) {
    if (!$isTableRowNode(row)) {
      continue;
    }
    if (row.getKey() === sumRow.getKey()) {
      break;
    }
    const cell = $getCellAtLogicalColumn(row, targetCol);
    if (cell) {
      total += $sumNumericFieldsInSubtree(cell);
    }
  }

  return total;
}

export function $recalculateAllTableSumFields() {
  const sumNodes = [];
  const stack = [...$getRoot().getChildren()];

  while (stack.length) {
    const node = stack.pop();
    if (!node) {
      continue;
    }
    if ($isTemplateInputFieldNode(node) && node.getFieldType() === 'sum') {
      sumNodes.push(node);
    }
    if ($isElementNode(node)) {
      stack.push(...node.getChildren());
    }
  }

  sumNodes.forEach((sumNode) => {
    const total = $calculateTableColumnSumForSumField(sumNode);
    const nextValue = ParseNumberRawInput(String(total));
    if (sumNode.getValue() !== nextValue) {
      sumNode.setValue(nextValue);
    }
  });
}

export function FormatSumFieldDisplay(value) {
  return FormatNumberDisplay(value);
}
