import { $findMatchingParent } from '@lexical/utils';
import {
  $getTableCellNodeFromLexicalNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $isTableCellNode,
  $isTableNode,
} from '@lexical/table';
import {
  $createParagraphNode,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
} from 'lexical';

import { $isLayoutContainerNode } from '../nodes/LayoutContainerNode';
import { $isLayoutItemNode } from '../nodes/LayoutItemNode';
import {
  $createTableFlexRowNode,
  $isTableFlexRowNode,
} from '../nodes/TableFlexRowNode';
import {
  $createTableWrapNode,
  $isTableWrapNode,
} from '../nodes/TableWrapNode';

export function $getTableNodeInSelection() {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) {
    return null;
  }
  const anchor = selection.anchor.getNode();
  const cell = $getTableCellNodeFromLexicalNode(anchor);
  if (cell) {
    try {
      return $getTableNodeFromLexicalNodeOrThrow(cell);
    } catch {
      return null;
    }
  }
  const wrap = $findMatchingParent(anchor, $isTableWrapNode);
  if (wrap) {
    const child = wrap.getFirstChild();
    return $isTableNode(child) ? child : null;
  }
  return null;
}

export function $getTableWrapForTable(tableNode) {
  const parent = tableNode.getParent();
  return $isTableWrapNode(parent) ? parent : null;
}

function $removeEmptyParagraphBefore(node) {
  const prev = node.getPreviousSibling();
  if ($isParagraphNode(prev) && prev.getTextContent().trim() === '') {
    prev.remove();
  }
}

/** 인라인 표를 이전 인라인 표와 같은 flex 행으로 묶음 */
export function $groupInlineTableWrap(wrapNode) {
  if (!$isTableWrapNode(wrapNode) || wrapNode.getMode() !== 'inline') {
    return wrapNode;
  }

  $removeEmptyParagraphBefore(wrapNode);

  const parent = wrapNode.getParent();
  if ($isTableFlexRowNode(parent)) {
    return wrapNode;
  }

  let prev = wrapNode.getPreviousSibling();
  if ($isParagraphNode(prev) && prev.getTextContent().trim() === '') {
    prev.remove();
    prev = wrapNode.getPreviousSibling();
  }

  if ($isTableWrapNode(prev) && prev.getMode() === 'inline') {
    let row = prev.getParent();
    if ($isTableFlexRowNode(row)) {
      wrapNode.remove();
      row.append(wrapNode);
    } else {
      row = $createTableFlexRowNode();
      prev.replace(row);
      row.append(prev);
      wrapNode.remove();
      row.append(wrapNode);
    }
    return wrapNode;
  }

  return wrapNode;
}

export function $wrapTableNode(tableNode, mode) {
  if (!tableNode || !$isTableNode(tableNode)) {
    return null;
  }
  const existing = $getTableWrapForTable(tableNode);
  if (existing) {
    existing.setMode(mode);
    if (mode === 'inline') {
      $groupInlineTableWrap(existing);
    }
    return existing;
  }
  const wrap = $createTableWrapNode(mode);
  tableNode.replace(wrap);
  wrap.append(tableNode);
  if (mode === 'inline') {
    $groupInlineTableWrap(wrap);
  }
  return wrap;
}

export function $unwrapTableWrap(wrapNode) {
  if (!$isTableWrapNode(wrapNode)) {
    return null;
  }
  const table = wrapNode.getFirstChild();
  if (!$isTableNode(table)) {
    wrapNode.remove();
    return null;
  }
  wrapNode.replace(table);
  return table;
}

export function $unwrapTableNode(tableNode) {
  const wrap = $getTableWrapForTable(tableNode);
  if (wrap) {
    return $unwrapTableWrap(wrap);
  }
  return tableNode;
}

export function $insertParagraphAfterBlock(node) {
  const paragraph = $createParagraphNode();
  node.insertAfter(paragraph);
  paragraph.selectStart();
  return paragraph;
}

export function $isInsideLayoutContainer(node) {
  return !!$findMatchingParent(node, $isLayoutContainerNode);
}

export function $isInsideLayoutItem(node) {
  return !!$findMatchingParent(node, $isLayoutItemNode);
}

/** minmax(0, 2fr) · 65% · 2fr · 92px 등 열 정의 개수 */
export function parseLayoutColumnSpecs(template) {
  const trimmed = String(template ?? '').trim();
  if (!trimmed) return [];

  const specs = trimmed.match(/minmax\([^)]+\)|[\d.]+%|[\d.]+fr|[\d.]+px/gi);
  if (specs?.length) {
    return specs;
  }

  return trimmed.split(/\s+/).filter(Boolean);
}

export function getItemsCountFromTemplate(template) {
  return parseLayoutColumnSpecs(template).length;
}
