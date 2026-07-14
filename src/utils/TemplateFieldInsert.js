/** 양식 필드 — 표 셀·커서 위치 삽입 */

import { $getTableCellNodeFromLexicalNode, $isTableCellNode } from '@lexical/table';
import {
  $createParagraphNode,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  $isTextNode,
} from 'lexical';

const DESIGN_TABLE_CELL_SELECTOR =
  '.pol-lex-table-cell, td.pol-lex-table-cell, .pol-lex-table-wrap td, .pol-lex-table-wrap th';

let lastDesignTableCellKey = null;
let lastInsertPreservedCellTarget = false;

export function resetFieldInsertPreservedCellTarget() {
  lastInsertPreservedCellTarget = false;
}

export function markFieldInsertPreservedCellTarget() {
  lastInsertPreservedCellTarget = true;
}

export function consumeFieldInsertPreservedCellTarget() {
  const preserved = lastInsertPreservedCellTarget;
  lastInsertPreservedCellTarget = false;
  return preserved;
}

export function getLastDesignTableCellKey() {
  return lastDesignTableCellKey;
}

export function setLastDesignTableCellKey(cellKey) {
  lastDesignTableCellKey = cellKey || null;
}

export function resolveDesignTableCellDom(target) {
  if (!(target instanceof Element)) {
    return null;
  }
  if (target.closest('.pol-template-approval-line-table, .pol-template-approval-line-field-host')) {
    return null;
  }
  const cell = target.closest(DESIGN_TABLE_CELL_SELECTOR);
  return cell instanceof HTMLElement ? cell : null;
}

function $isParagraphEmpty(paragraph) {
  return paragraph.getTextContent() === '' && paragraph.getChildrenSize() === 0;
}

/** @param {import('@lexical/table').TableCellNode} cellNode */
export function $focusTableCellForFieldInsert(cellNode) {
  if (!$isTableCellNode(cellNode)) {
    return;
  }

  const paragraphs = cellNode.getChildren().filter($isParagraphNode);
  if (!paragraphs.length) {
    const paragraph = $createParagraphNode();
    cellNode.append(paragraph);
    paragraph.selectEnd();
    return;
  }

  const targetParagraph =
    paragraphs.find((child) => child.getTextContent().length > 0) || paragraphs[0];
  const lastDescendant = targetParagraph.getLastDescendant();
  if ($isTextNode(lastDescendant)) {
    lastDescendant.select();
    return;
  }
  targetParagraph.selectEnd();
}

/** @param {import('@lexical/table').TableCellNode} cellNode */
export function $appendDecoratorToTableCell(cellNode, decoratorNode) {
  if (!$isTableCellNode(cellNode)) {
    return null;
  }

  const paragraphs = cellNode.getChildren().filter($isParagraphNode);
  if (!paragraphs.length) {
    const paragraph = $createParagraphNode();
    paragraph.append(decoratorNode);
    cellNode.append(paragraph);
    return decoratorNode.getKey();
  }

  const soleEmpty = paragraphs.length === 1 && $isParagraphEmpty(paragraphs[0]);
  if (soleEmpty) {
    paragraphs[0].append(decoratorNode);
    return decoratorNode.getKey();
  }

  const paragraph = $createParagraphNode();
  paragraph.append(decoratorNode);
  cellNode.append(paragraph);
  return decoratorNode.getKey();
}

function $resolveTableCellFromSelection() {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) {
    return null;
  }

  const anchorNode = selection.anchor.getNode();
  if ($isTableCellNode(anchorNode)) {
    return anchorNode;
  }
  return $getTableCellNodeFromLexicalNode(anchorNode);
}

/** @param {import('lexical').LexicalNode} decoratorNode */
export function $insertTemplateDecoratorNode(decoratorNode) {
  const cellFromSelection = $resolveTableCellFromSelection();
  if (cellFromSelection) {
    setLastDesignTableCellKey(cellFromSelection.getKey());
    markFieldInsertPreservedCellTarget();
    return $appendDecoratorToTableCell(cellFromSelection, decoratorNode);
  }

  const fallbackKey = getLastDesignTableCellKey();
  if (fallbackKey) {
    const cell = $getNodeByKey(fallbackKey);
    if ($isTableCellNode(cell)) {
      markFieldInsertPreservedCellTarget();
      return $appendDecoratorToTableCell(cell, decoratorNode);
    }
  }

  const selection = $getSelection();
  if ($isRangeSelection(selection)) {
    selection.insertNodes([decoratorNode]);
    return decoratorNode.getKey();
  }

  $getRoot().append(decoratorNode);
  return decoratorNode.getKey();
}
