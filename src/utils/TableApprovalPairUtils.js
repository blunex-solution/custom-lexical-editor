/**
 * 표 + 결재선 — flex 행으로 나란히 묶기 (문서 헤더 패턴)
 */
import { $insertNodeToNearestRoot } from '@lexical/utils';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import {
  $isTableCellNode,
  $isTableNode,
  $isTableRowNode,
} from '@lexical/table';
import {
  $createParagraphNode,
  $createTextNode,
  $getNodeByKey,
  $isParagraphNode,
} from 'lexical';

import {
  APPROVAL_LINE_LAYOUT_MATRIX,
  DEFAULT_MATRIX_COLUMN_PRESET,
  GetDefaultExtraRowsForLayout,
} from './TemplateApprovalLineConfig';
import { $createTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';
import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';
import {
  $createTableFlexRowNode,
  $isTableFlexRowNode,
} from '../nodes/TableFlexRowNode';
import {
  $createTableWrapNode,
  $isTableWrapNode,
} from '../nodes/TableWrapNode';

export function $wrapContainsTable(wrapNode) {
  if (!$isTableWrapNode(wrapNode)) {
    return $isTableNode(wrapNode);
  }
  return $isTableNode(wrapNode.getFirstChild());
}

export function $wrapContainsApprovalLine(wrapNode) {
  if ($isTemplateApprovalLineNode(wrapNode)) {
    return true;
  }
  if (!$isTableWrapNode(wrapNode)) {
    return false;
  }
  return $isTemplateApprovalLineNode(wrapNode.getFirstChild());
}

/** flex 행에서 wrap을 분리해 root 직속(또는 형제)으로 이동 */
export function $extractWrapFromFlexRow(wrapNode) {
  if (!$isTableWrapNode(wrapNode)) {
    return wrapNode;
  }

  const row = wrapNode.getParent();
  if (!$isTableFlexRowNode(row)) {
    return wrapNode;
  }

  wrapNode.remove();
  row.insertBefore(wrapNode);

  if (row.getChildrenSize() === 0) {
    row.remove();
  } else if (row.getChildrenSize() === 1) {
    const remaining = row.getFirstChild();
    if (remaining) {
      remaining.remove();
      row.insertAfter(remaining);
    }
    row.remove();
  }

  return wrapNode;
}

const DOC_META_ROW_LABELS = ['요청번호', '수신', '발신', '제목', '요청일자'];
const DOC_HEADER_APPROVER_COL_WIDTH = 48;

function $isDocHeaderPair(wraps) {
  if (wraps.length !== 2) {
    return false;
  }
  const hasTable = wraps.some((wrap) => $wrapContainsTable(wrap));
  const hasApproval = wraps.some((wrap) => $wrapContainsApprovalLine(wrap));
  return hasTable && hasApproval;
}

function $setCellLabelText(cell, label) {
  if (!$isTableCellNode(cell) || !label) {
    return;
  }
  cell.clear();
  const paragraph = $createParagraphNode();
  paragraph.append($createTextNode(label));
  cell.append(paragraph);
}

function $prefillDocMetaTable(tableNode) {
  if (!$isTableNode(tableNode)) {
    return;
  }
  const rows = tableNode.getChildren().filter($isTableRowNode);
  rows.forEach((row, rowIndex) => {
    const label = DOC_META_ROW_LABELS[rowIndex];
    if (!label) {
      return;
    }
    const firstCell = row.getFirstChild();
    if ($isTableCellNode(firstCell)) {
      $setCellLabelText(firstCell, label);
    }
  });
}

function $normalizeInlineWrap(node) {
  if (!$isTableWrapNode(node)) {
    return null;
  }
  const latest = node.getLatest();
  latest.setMode('inline');
  return latest;
}

/** @param {import('../nodes/TableWrapNode').TableWrapNode[]} wraps */
export function $mergeWrapsInFlexRow(wraps) {
  const normalized = wraps.map($normalizeInlineWrap).filter(Boolean);
  if (normalized.length < 2) {
    return normalized[0] || null;
  }

  const anchor = normalized[0];
  const parent = anchor.getParent();
  const insertRef = anchor.getNextSibling();

  normalized.forEach((wrap) => {
    $extractWrapFromFlexRow(wrap);
    wrap.remove();
  });

  const row = $createTableFlexRowNode($isDocHeaderPair(normalized));
  normalized.forEach((wrap) => {
    row.append(wrap);
  });

  if (insertRef) {
    insertRef.insertBefore(row);
  } else if (parent) {
    parent.append(row);
  }

  return row;
}

export function $findAdjacentTableWrap(wrap, preferSide) {
  let sibling =
    preferSide === 'left' ? wrap.getPreviousSibling() : wrap.getNextSibling();

  while (sibling) {
    if ($isTableWrapNode(sibling) && $wrapContainsTable(sibling)) {
      return sibling;
    }
    if ($isTableFlexRowNode(sibling)) {
      const inner =
        preferSide === 'left'
          ? sibling.getLastChild()
          : sibling.getFirstChild();
      if ($isTableWrapNode(inner) && $wrapContainsTable(inner)) {
        return inner;
      }
    }
    sibling =
      preferSide === 'left'
        ? sibling.getPreviousSibling()
        : sibling.getNextSibling();
  }

  return null;
}

function $findAdjacentApprovalWrap(wrap, preferSide) {
  let sibling =
    preferSide === 'left' ? wrap.getPreviousSibling() : wrap.getNextSibling();

  while (sibling) {
    if ($isTableWrapNode(sibling) && $wrapContainsApprovalLine(sibling)) {
      return sibling;
    }
    if ($isTableFlexRowNode(sibling)) {
      const inner =
        preferSide === 'left'
          ? sibling.getLastChild()
          : sibling.getFirstChild();
      if ($isTableWrapNode(inner) && $wrapContainsApprovalLine(inner)) {
        return inner;
      }
    }
    sibling =
      preferSide === 'left'
        ? sibling.getPreviousSibling()
        : sibling.getNextSibling();
  }

  return null;
}

/**
 * 결재선·표 wrap을 인접 블록과 flex 행으로 묶음
 * @param {'left'|'right'} side — 결재선 기준 배치 (right = 표 왼쪽·결재선 오른쪽)
 */
export function $pairWrapWithAdjacentBlock(wrap, side = 'right') {
  if (!$isTableWrapNode(wrap)) {
    return wrap;
  }

  const latest = $extractWrapFromFlexRow(wrap.getLatest());
  latest.setMode('inline');

  if ($wrapContainsApprovalLine(latest)) {
    const tableWrap = $findAdjacentTableWrap(latest, 'left');
    if (tableWrap) {
      return $mergeWrapsInFlexRow([tableWrap, latest]);
    }
    return latest;
  }

  if ($wrapContainsTable(latest)) {
    const approvalWrap = $findAdjacentApprovalWrap(
      latest,
      side === 'right' ? 'right' : 'left',
    );
    if (approvalWrap) {
      return side === 'right'
        ? $mergeWrapsInFlexRow([latest, approvalWrap])
        : $mergeWrapsInFlexRow([approvalWrap, latest]);
    }
  }

  return latest;
}

/** 표·결재선 혼합 드래그 — float 대신 flex 행 */
export function $applyFlexSideBySideLayout(draggedWrap, targetWrap, side) {
  const draggedLatest = $extractWrapFromFlexRow(draggedWrap.getLatest());
  const targetLatest = $extractWrapFromFlexRow(targetWrap.getLatest());

  const tableWrap = $wrapContainsTable(draggedLatest)
    ? draggedLatest
    : $wrapContainsTable(targetLatest)
      ? targetLatest
      : null;
  const approvalWrap = $wrapContainsApprovalLine(draggedLatest)
    ? draggedLatest
    : $wrapContainsApprovalLine(targetLatest)
      ? targetLatest
      : null;

  if (!tableWrap || !approvalWrap) {
    return false;
  }

  const ordered =
    side === 'left' ? [draggedLatest, targetLatest] : [targetLatest, draggedLatest];

  if (!$wrapContainsTable(ordered[0]) || !$wrapContainsApprovalLine(ordered[1])) {
    return $mergeWrapsInFlexRow(
      side === 'left' ? [approvalWrap, tableWrap] : [tableWrap, approvalWrap],
    );
  }

  return $mergeWrapsInFlexRow(ordered);
}

let pendingDocHeaderTableWrapKey = null;

/**
 * 문서정보 표(좌) + 매트릭스 결재선(우) — 한 flex 행으로 삽입
 * @param {import('lexical').LexicalEditor} editor
 */
export function insertDocMetaWithApprovalLineBlock(editor) {
  pendingDocHeaderTableWrapKey = null;

  editor.update(() => {
    const row = $createTableFlexRowNode(true);
    const tableWrap = $createTableWrapNode('inline');
    const placeholder = $createParagraphNode();
    tableWrap.append(placeholder);

    const approvalNode = $createTemplateApprovalLineNode({
      fieldId: '',
      boxName: '결재',
      layoutVariant: APPROVAL_LINE_LAYOUT_MATRIX,
      maxApprovers: 7,
      columnPreset: DEFAULT_MATRIX_COLUMN_PRESET,
      extraRows: GetDefaultExtraRowsForLayout(APPROVAL_LINE_LAYOUT_MATRIX),
      labelWidth: 24,
      approverColWidths: Array.from({ length: 7 }, () => DOC_HEADER_APPROVER_COL_WIDTH),
      headerHeight: 20,
      extraRowHeight: 28,
    });
    const approvalWrap = $createTableWrapNode('inline');
    approvalWrap.append(approvalNode);

    row.append(tableWrap);
    row.append(approvalWrap);
    $insertNodeToNearestRoot(row);

    pendingDocHeaderTableWrapKey = tableWrap.getKey();
    placeholder.selectEnd();
  });

  queueMicrotask(() => {
    editor.dispatchCommand(INSERT_TABLE_COMMAND, {
      columns: '4',
      rows: '5',
      includeHeaders: false,
    });

    queueMicrotask(() => {
      editor.update(() => {
        const tableWrapKey = pendingDocHeaderTableWrapKey;
        pendingDocHeaderTableWrapKey = null;
        if (!tableWrapKey) {
          return;
        }
        const tableWrap = $getNodeByKey(tableWrapKey);
        if (!$isTableWrapNode(tableWrap)) {
          return;
        }
        tableWrap.getChildren().forEach((child) => {
          if ($isParagraphNode(child) && child.getTextContent().trim() === '') {
            child.remove();
          }
        });
        const tableNode = tableWrap.getChildren().find($isTableNode);
        if (tableNode) {
          $prefillDocMetaTable(tableNode);
        }
      });
    });
  });
}
