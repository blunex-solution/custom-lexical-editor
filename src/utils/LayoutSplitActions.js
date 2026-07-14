/**
 * 2열 레이아웃(글+표) · meta-approval-split — 비율 읽기/적용
 */
import { $getNearestNodeFromDOMNode } from 'lexical';

import {
  getMetaApprovalSplitCells,
  isMetaApprovalSplitTable,
  isTextTableLayoutContainer,
  META_APPROVAL_SPLIT_KIND,
} from './LayoutBlockUtils';
import { $isLayoutContainerNode } from '../nodes/LayoutContainerNode';
import {
  applyLayoutSplitToElement,
  applySplitTableColumns,
  ratioFromPointer,
  ratioFromTemplate,
} from './LayoutResizeUtils';

export function isSplittableLayoutTarget(el) {
  if (!(el instanceof HTMLElement)) {
    return false;
  }
  if (isMetaApprovalSplitTable(el)) {
    return getMetaApprovalSplitCells(el) !== null;
  }
  return isTextTableLayoutContainer(el);
}

export function readSplitRatio(targetEl) {
  if (!(targetEl instanceof HTMLElement)) {
    return 2 / 3;
  }

  const fromAttr = targetEl.getAttribute('data-layout-split');
  if (fromAttr) {
    const parsed = parseFloat(fromAttr);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  if (isMetaApprovalSplitTable(targetEl)) {
    return 0.58;
  }

  const template =
    targetEl.style.gridTemplateColumns ||
    targetEl.getAttribute('data-template-columns');
  return template ? ratioFromTemplate(template) : 2 / 3;
}

export function applySplitRatioToDom(targetEl, leftRatio) {
  if (isMetaApprovalSplitTable(targetEl)) {
    applySplitTableColumns(targetEl, leftRatio);
    return;
  }
  applyLayoutSplitToElement(targetEl, leftRatio);
}

/** @param {import('lexical').LexicalEditor} editor */
export function commitSplitRatio(editor, targetEl, leftRatio) {
  applySplitRatioToDom(targetEl, leftRatio);

  if (isMetaApprovalSplitTable(targetEl)) {
    return;
  }

  const template = targetEl.getAttribute('data-template-columns');
  if (!template) {
    return;
  }

  editor.update(() => {
    let node = $getNearestNodeFromDOMNode(targetEl);
    while (node) {
      if ($isLayoutContainerNode(node)) {
        node.setTemplateColumns(template);
        break;
      }
      node = node.getParent();
    }
  });
}

export function ratioFromPointerOnTarget(targetEl, clientX) {
  return ratioFromPointer(targetEl, clientX);
}

export function isSplittableFormBlock(blockInfo) {
  if (!blockInfo?.el) {
    return false;
  }
  return (
    blockInfo.isTextTableLayout ||
    blockInfo.blockId === META_APPROVAL_SPLIT_KIND ||
    isSplittableLayoutTarget(blockInfo.el)
  );
}
