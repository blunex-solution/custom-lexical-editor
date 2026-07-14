/** 결재선 — 표 블록과 동일한 래퍼·이동·정렬 */

import { $getNearestNodeFromDOMNode, $getNodeByKey, isHTMLElement } from 'lexical';

import { $getBlockControlAncestor } from './DragBlockUtils';
import { measureBlockDomInPortalForOverlay } from './EditorPortalUtils';
import {
  GetApprovalLineMinTotalWidth,
  GetApprovalLineTotalWidth,
  ScaleApprovalLineSizes,
} from './TemplateApprovalLineSizes';
import {
  $extractWrapFromFlexRow,
  $findAdjacentTableWrap,
  $pairWrapWithAdjacentBlock,
  $wrapContainsApprovalLine,
  $wrapContainsTable,
} from './TableApprovalPairUtils';
import { $isTableFlexRowNode } from '../nodes/TableFlexRowNode';
import { $groupInlineTableWrap } from './TableLayoutUtils';
import {
  $createTableWrapNode,
  $isTableWrapNode,
} from '../nodes/TableWrapNode';
import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';

/** @typedef {import('../nodes/TableWrapNode').TableWrapMode} TableWrapMode */

export const APPROVAL_LINE_PLACEMENT_OPTIONS = [
  { value: 'block', label: '단독 (전체 너비)' },
  { value: 'float-left', label: '왼쪽 (표 옆)' },
  { value: 'float-right', label: '오른쪽 (표 옆)' },
  { value: 'inline', label: '한 줄 나란히' },
];

export function $getApprovalLineWrap(approvalLineNode) {
  const parent = approvalLineNode?.getParent();
  return $isTableWrapNode(parent) ? parent : null;
}

export function $getApprovalLineWrapMode(approvalLineNode) {
  const wrap = $getApprovalLineWrap(approvalLineNode);
  if (!wrap) {
    return 'block';
  }

  const mode = wrap.getMode();
  if (mode === 'float-left' || mode === 'float-right' || mode === 'block') {
    return mode;
  }

  const flexRow = wrap.getParent();
  if ($isTableFlexRowNode(flexRow)) {
    const wraps = flexRow.getChildren().filter($isTableWrapNode);
    if (wraps.length >= 2 && $wrapContainsTable(wraps[0]) && $wrapContainsApprovalLine(wrap)) {
      return 'float-right';
    }
  }

  return 'inline';
}

export function $setApprovalLineWrapMode(approvalLineNode, mode = 'block') {
  const latest = approvalLineNode.getLatest();
  let wrap = $getApprovalLineWrap(latest);
  if (!wrap) {
    wrap = $wrapTemplateApprovalLineNode(latest, 'block');
  }

  const flexRow = wrap.getParent();
  const inDocHeader = $isTableFlexRowNode(flexRow) && flexRow.isDocHeaderRow();

  if (inDocHeader) {
    if (mode === 'block') {
      $extractWrapFromFlexRow(wrap);
      wrap.setMode('block');
    }
    return wrap;
  }

  if (mode === 'block') {
    if ($isTableFlexRowNode(flexRow)) {
      $extractWrapFromFlexRow(wrap);
    }
    wrap.setMode('block');
    return wrap;
  }

  if (mode === 'float-left' || mode === 'float-right') {
    const adjacentSide = mode === 'float-right' ? 'left' : 'right';
    const tableWrap = $findAdjacentTableWrap(wrap, adjacentSide);
    if (tableWrap) {
      return $pairWrapWithAdjacentBlock(
        wrap,
        mode === 'float-right' ? 'right' : 'left',
      );
    }
    if ($isTableFlexRowNode(flexRow)) {
      $extractWrapFromFlexRow(wrap);
    }
    wrap.setMode(mode);
    return wrap;
  }

  wrap.setMode('inline');
  if (!$isTableFlexRowNode(wrap.getParent())) {
    const prev = wrap.getPreviousSibling();
    if ($isTableWrapNode(prev) && prev.getMode() === 'inline') {
      $groupInlineTableWrap(wrap);
    }
  }
  return wrap;
}

export function $wrapTemplateApprovalLineNode(approvalLineNode, mode = 'block') {
  const latest = approvalLineNode.getLatest();
  const existing = $getApprovalLineWrap(latest);
  if (existing) {
    if (existing.getMode() !== mode) {
      existing.setMode(mode);
    }
    return existing;
  }

  const wrap = $createTableWrapNode(mode);
  const parent = latest.getParent();
  if (parent) {
    latest.replace(wrap);
    wrap.append(latest);
  } else {
    wrap.append(latest);
  }
  return wrap;
}

export function $ensureTemplateApprovalLineWrapped(approvalLineNode, mode = 'block') {
  const parent = approvalLineNode.getParent();
  if (parent?.getType() === 'root') {
    return $wrapTemplateApprovalLineNode(approvalLineNode, mode);
  }
  return $getApprovalLineWrap(approvalLineNode);
}

export function $setApprovalLineTotalWidth(approvalLineNode, totalWidth) {
  const node = approvalLineNode.getLatest();
  if (!$isTemplateApprovalLineNode(node)) {
    return;
  }
  const startSizes = {
    labelWidth: node.getLabelWidth(),
    approverColWidths: node.getApproverColWidths(),
    headerHeight: node.getHeaderHeight(),
    signHeight: node.getSignHeight(),
  };
  const currentTotal = GetApprovalLineTotalWidth(startSizes);
  if (!currentTotal) {
    return;
  }
  const minTotal = GetApprovalLineMinTotalWidth(node.getMaxApprovers());
  const nextTotal = Math.max(minTotal, Math.round(totalWidth));
  const scaleX = nextTotal / currentTotal;
  const nextSizes = ScaleApprovalLineSizes(
    startSizes,
    scaleX,
    1,
    node.getMaxApprovers(),
  );
  node.setApprovalLineSizes(nextSizes);
}

const ALIGN_TO_WRAP_MODE = {
  left: 'float-left',
  right: 'float-right',
  center: 'block',
  justify: 'block',
};

export function applyTemplateFieldBlockAlign(editor, align, selectedNodeKey) {
  if (!selectedNodeKey || !align) {
    return false;
  }

  let applied = false;
  editor.update(() => {
    const node = $getNodeByKey(selectedNodeKey);
    if (!$isTemplateApprovalLineNode(node)) {
      return;
    }

    const mode = ALIGN_TO_WRAP_MODE[align] ?? 'block';
    const wrap = $setApprovalLineWrapMode(node, mode);

    if (mode === 'block') {
      wrap.setFormat(align === 'justify' ? 'left' : align);
    }

    applied = true;
  });
  return applied;
}

function findApprovalLineHost(target, root) {
  if (!isHTMLElement(target)) {
    return null;
  }
  const host = target.closest(
    '.pol-template-field--approvalLine, .pol-template-approval-line-field-host',
  );
  if (!(host instanceof HTMLElement) || !root.contains(host)) {
    return null;
  }
  return host;
}

/**
 * @returns {{ kind: 'approvalLine', blockDom: HTMLElement, contentNodeKey: string, blockNodeKey: string, isNestedTable: false } | null}
 */
export function resolveApprovalLineBlockFromTarget(editor, target) {
  const root = editor.getRootElement();
  if (!root) {
    return null;
  }

  const host = findApprovalLineHost(target, root);
  if (!host) {
    return null;
  }

  return editor.getEditorState().read(() => {
    const lineNode = $getNearestNodeFromDOMNode(host);
    if (!$isTemplateApprovalLineNode(lineNode)) {
      return null;
    }

    const blockNode = $getBlockControlAncestor(lineNode);
    if (!blockNode) {
      return null;
    }

    const blockDom = editor.getElementByKey(blockNode.getKey());
    if (!(blockDom instanceof HTMLElement)) {
      return null;
    }

    return {
      kind: 'approvalLine',
      blockDom,
      contentNodeKey: lineNode.getKey(),
      blockNodeKey: blockNode.getKey(),
      isNestedTable: false,
    };
  }, { editor });
}

export function measureApprovalLineBlockRect(blockDom, portalEl = document.body) {
  return measureBlockDomInPortalForOverlay(blockDom, portalEl);
}
