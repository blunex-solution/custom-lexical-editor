/**
 * 인라인 이미지 이동 — 표 셀 ↔ 본문 문단·블록 사이
 */
import { $findMatchingParent } from '@lexical/utils';
import {
  $createParagraphNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $getRoot,
  $isElementNode,
  $isParagraphNode,
} from 'lexical';
import {
  $getTableCellNodeFromLexicalNode,
  $isTableCellNode,
  $isTableNode,
} from '@lexical/table';

import { $getTopLevelBlockAncestor } from './DragBlockUtils';
import { $isLayoutItemNode } from '../nodes/LayoutItemNode';
import { $isLayoutContainerNode } from '../nodes/LayoutContainerNode';
import {
  $createInlineImageNode,
  $isInlineImageNode,
} from '../nodes/InlineImageNode';
import { $isTableFlexRowNode } from '../nodes/TableFlexRowNode';
import { $normalizeTableCellParagraphs } from './TableImageFit';
import { $isTableWrapNode } from '../nodes/TableWrapNode';

export const POL_INLINE_IMAGE_DRAG_TYPE = 'application/x-pol-lex-inline-image';

const TABLE_CELL_CLASS = 'pol-lex-table-cell';
const INLINE_IMAGE_WRAP_CLASS = 'pol-lex-inline-image-wrap';
const LAYOUT_RESIZE_HANDLE_CLASS = 'pol-lex-layout-resize-gutter--injected';

function $cloneInlineImagePayload(imageNode) {
  return {
    src: imageNode.getSrc(),
    altText: imageNode.getAltText(),
    width: imageNode.getWidth(),
    height: imageNode.getHeight(),
    align: imageNode.getAlign?.() ?? 'left',
    userSized: imageNode.getUserSized?.() === true,
  };
}

function $isTopLevelBodyBlock(node) {
  if (!node) return false;
  return (
    $isParagraphNode(node) ||
    $isTableNode(node) ||
    $isTableWrapNode(node) ||
    $isTableFlexRowNode(node) ||
    $isLayoutContainerNode(node) ||
    $isElementNode(node)
  );
}

function normalizeDomTarget(eventTarget, rootEl, draggingImageKey) {
  let dom = eventTarget;
  if (!dom || !rootEl) return null;
  if (dom.nodeType === Node.TEXT_NODE) {
    dom = dom.parentElement;
  }
  while (dom && dom !== rootEl) {
    if (
      draggingImageKey &&
      dom instanceof HTMLElement &&
      (dom.dataset.polInlineImageKey === draggingImageKey ||
        (dom.classList.contains(INLINE_IMAGE_WRAP_CLASS) &&
          dom.dataset.polInlineImageKey === draggingImageKey))
    ) {
      dom = dom.parentElement;
      continue;
    }
    if (
      dom instanceof HTMLElement &&
      dom.classList.contains(LAYOUT_RESIZE_HANDLE_CLASS)
    ) {
      dom = dom.parentElement;
      continue;
    }
    break;
  }
  return dom;
}

/** 드래그 중 커서 아래 실제 드롭 대상 (이미지·레이아웃 핸들 제외) */
export function resolveDropDomTarget(editor, clientX, clientY, fallbackTarget, draggingImageKey) {
  const rootEl = editor.getRootElement();
  if (!rootEl) return normalizeDomTarget(fallbackTarget, rootEl, draggingImageKey);

  const elements = document.elementsFromPoint(clientX, clientY);
  for (const el of elements) {
    if (!(el instanceof HTMLElement)) continue;
    if (!rootEl.contains(el)) continue;
    if (
      draggingImageKey &&
      el.closest(`[data-pol-inline-image-key="${draggingImageKey}"]`)
    ) {
      continue;
    }
    if (el.classList.contains(LAYOUT_RESIZE_HANDLE_CLASS)) continue;
    return normalizeDomTarget(el, rootEl, draggingImageKey);
  }

  return normalizeDomTarget(fallbackTarget, rootEl, draggingImageKey);
}

function findTableCellDom(dom, rootEl) {
  let el = dom;
  while (el && el !== rootEl) {
    if (el instanceof HTMLElement && el.classList.contains(TABLE_CELL_CLASS)) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}

function $resolveParagraphFromDom(editor, dom, rootEl) {
  let el = dom;
  while (el && el !== rootEl) {
    const lexicalNode = $getNearestNodeFromDOMNode(el);
    if (lexicalNode && $isParagraphNode(lexicalNode)) {
      const paragraphDom = editor.getElementByKey(lexicalNode.getKey());
      if (paragraphDom) {
        return { type: 'paragraph', node: lexicalNode, dom: paragraphDom };
      }
    }
    el = el.parentElement;
  }
  return null;
}

function $getOrCreateParagraphInLayoutItem(layoutItem) {
  let paragraph = layoutItem.getChildren().find($isParagraphNode);
  if (!paragraph) {
    paragraph = $createParagraphNode();
    layoutItem.append(paragraph);
  }
  return paragraph;
}

function $resolveLayoutItemParagraph(editor, dom, rootEl) {
  let el = dom;
  while (el && el !== rootEl) {
    const lexicalNode = $getNearestNodeFromDOMNode(el);
    if (lexicalNode) {
      const layoutItem = $findMatchingParent(lexicalNode, $isLayoutItemNode);
      if (layoutItem) {
        const paragraph = $getOrCreateParagraphInLayoutItem(layoutItem);
        const paragraphDom = editor.getElementByKey(paragraph.getKey());
        if (paragraphDom) {
          return { type: 'paragraph', node: paragraph, dom: paragraphDom };
        }
      }
    }
    el = el.parentElement;
  }
  return null;
}

function $resolveBlockFromRootY(editor, clientY) {
  const root = $getRoot();
  const children = root.getChildren();
  if (!children.length) {
    return { type: 'append-root' };
  }

  let resolved = { type: 'append-root' };
  for (const child of children) {
    const dom = editor.getElementByKey(child.getKey());
    if (!dom) continue;
    const rect = dom.getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) {
      return {
        type: 'before-block',
        block: child,
        dom,
      };
    }
    resolved = {
      type: 'after-block',
      block: child,
      dom,
    };
  }

  return resolved;
}

function $resolveBodyDropTarget(editor, dom, clientY) {
  const rootEl = editor.getRootElement();
  if (!rootEl) return null;

  const paragraphTarget = $resolveParagraphFromDom(editor, dom, rootEl);
  if (paragraphTarget) {
    return paragraphTarget;
  }

  const layoutParagraph = $resolveLayoutItemParagraph(editor, dom, rootEl);
  if (layoutParagraph) {
    return layoutParagraph;
  }

  let el = dom;
  while (el && el !== rootEl) {
    const lexicalNode = $getNearestNodeFromDOMNode(el);
    if (lexicalNode && $isTableCellNode(lexicalNode)) {
      return null;
    }
    el = el.parentElement;
  }

  el = dom;
  while (el && el !== rootEl) {
    const lexicalNode = $getNearestNodeFromDOMNode(el);
    if (!lexicalNode) {
      el = el.parentElement;
      continue;
    }

    const top = $getTopLevelBlockAncestor(lexicalNode);
    if (top && $isTopLevelBodyBlock(top)) {
      const blockDom = editor.getElementByKey(top.getKey());
      if (!blockDom) {
        el = el.parentElement;
        continue;
      }

      const rect = blockDom.getBoundingClientRect();
      const after = clientY > rect.top + rect.height / 2;
      return {
        type: after ? 'after-block' : 'before-block',
        block: top,
        dom: blockDom,
      };
    }

    el = el.parentElement;
  }

  return null;
}

/**
 * @returns {{ type: 'cell', dom: HTMLElement }
 *   | { type: 'paragraph', node: import('lexical').ParagraphNode, dom: HTMLElement }
 *   | { type: 'before-block' | 'after-block', block: import('lexical').LexicalNode, dom: HTMLElement }
 *   | { type: 'append-root' }
 *   | null}
 */
export function $resolveInlineImageDropTarget(
  editor,
  clientX,
  clientY,
  eventTarget,
  draggingImageKey = null
) {
  const rootEl = editor.getRootElement();
  if (!rootEl) return null;

  const dom = normalizeDomTarget(eventTarget, rootEl, draggingImageKey);
  if (!dom) {
    return $resolveBlockFromRootY(editor, clientY);
  }

  const cellDom = findTableCellDom(dom, rootEl);
  if (cellDom) {
    return { type: 'cell', dom: cellDom };
  }

  if (dom === rootEl || dom.classList?.contains('pol-lexical-content-editable')) {
    return $resolveBlockFromRootY(editor, clientY);
  }

  const layoutParagraph = $resolveLayoutItemParagraph(editor, dom, rootEl);
  if (layoutParagraph) {
    return layoutParagraph;
  }

  return $resolveBlockFromRootY(editor, clientY);
}

/**
 * 포인터 좌표로 이미지 이동 — 제거 후 드롭 위치 재계산 (stale block 방지)
 * editor.update() 안에서 호출
 */
export function $moveInlineImageAtPoint(editor, imageKey, clientX, clientY, eventTarget) {
  const imageNode = $getNodeByKey(imageKey);
  if (!$isInlineImageNode(imageNode)) {
    return null;
  }

  const payload = $captureInlineImageDisplaySize(editor, imageNode);
  const { sourceCellKey } = $removeInlineImageWithCleanup(imageNode);

  const domTarget = resolveDropDomTarget(
    editor,
    clientX,
    clientY,
    eventTarget,
    null
  );
  const dropTarget = $resolveInlineImageDropTarget(
    editor,
    clientX,
    clientY,
    domTarget,
    null
  );
  if (!dropTarget) {
    return null;
  }

  if (dropTarget.type === 'cell') {
    const cellNode = $getNearestNodeFromDOMNode(dropTarget.dom);
    if (!$isTableCellNode(cellNode)) return null;
    const newImage = $createInlineImageNode(payload);
    const targetCellKey = $appendInlineImageToCell(newImage, cellNode);
    return { newImage, sourceCellKey, targetCellKey };
  }

  const newImage = $createInlineImageNode(payload);
  const result = $insertInlineImageAtDropTarget(newImage, dropTarget);
  if (!result) return null;

  return {
    ...result,
    sourceCellKey,
  };
}

function $captureInlineImageDisplaySize(editor, imageNode) {
  const payload = $cloneInlineImagePayload(imageNode);
  if (payload.width !== 'inherit' && payload.height !== 'inherit') {
    return payload;
  }

  const rootDom = editor.getElementByKey(imageNode.getKey());
  const img =
    rootDom?.querySelector?.('.pol-lex-inline-image') ||
    rootDom?.querySelector?.('img');
  if (!img) {
    return payload;
  }

  const width = Math.max(1, Math.round(img.offsetWidth || img.clientWidth));
  const height = Math.max(1, Math.round(img.offsetHeight || img.clientHeight));
  if (!width || !height) {
    return payload;
  }

  return {
    ...payload,
    width,
    height,
  };
}

function $removeInlineImageWithCleanup(imageNode) {
  const sourceCell = $getTableCellNodeFromLexicalNode(imageNode);
  const parent = imageNode.getParent();
  imageNode.remove();

  if ($isParagraphNode(parent) && parent.getChildrenSize() === 0) {
    parent.remove();
  }

  if (sourceCell) {
    $normalizeTableCellParagraphs(sourceCell);
  }

  return { sourceCellKey: sourceCell?.getKey() ?? null };
}

function $appendInlineImageToCell(newImage, cellNode) {
  $normalizeTableCellParagraphs(cellNode);
  let paragraph = cellNode.getChildren().find($isParagraphNode);
  if (!paragraph) {
    paragraph = $createParagraphNode();
    cellNode.append(paragraph);
  }
  paragraph.append(newImage);
  return cellNode.getKey();
}

/** @param {import('@lexical/table').TableCellNode} cellNode */
export function $insertNewInlineImageIntoTableCell(cellNode, { src, altText = '' } = {}) {
  $normalizeTableCellParagraphs(cellNode);
  const paragraph = $createParagraphNode();
  const imageNode = $createInlineImageNode({ src, altText });
  paragraph.append(imageNode);
  cellNode.append(paragraph);
  return { imageNode, cellKey: cellNode.getKey() };
}

/** @param {ReturnType<typeof $resolveInlineImageDropTarget>} dropTarget */
function $insertInlineImageAtDropTarget(newImage, dropTarget) {
  if (!dropTarget) return null;

  if (dropTarget.type === 'cell') {
    const cellNode = $getNearestNodeFromDOMNode(dropTarget.dom);
    if (!$isTableCellNode(cellNode)) return null;
    const targetCellKey = $appendInlineImageToCell(newImage, cellNode);
    return { newImage, targetCellKey };
  }

  if (dropTarget.type === 'paragraph') {
    dropTarget.node.append(newImage);
    return { newImage, targetCellKey: null };
  }

  if (dropTarget.type === 'before-block' || dropTarget.type === 'after-block') {
    const paragraph = $createParagraphNode();
    paragraph.append(newImage);
    if (dropTarget.type === 'before-block') {
      dropTarget.block.insertBefore(paragraph);
    } else {
      dropTarget.block.insertAfter(paragraph);
    }
    return { newImage, targetCellKey: null };
  }

  if (dropTarget.type === 'append-root') {
    const paragraph = $createParagraphNode();
    paragraph.append(newImage);
    $getRoot().append(paragraph);
    return { newImage, targetCellKey: null };
  }

  return null;
}

export function $moveInlineImageToTableCell(imageKey, targetCellNode) {
  const imageNode = $getNodeByKey(imageKey);
  if (!$isInlineImageNode(imageNode) || !$isTableCellNode(targetCellNode)) {
    return false;
  }

  const sourceCell = $getTableCellNodeFromLexicalNode(imageNode);
  if (sourceCell && sourceCell.getKey() === targetCellNode.getKey()) {
    return false;
  }

  const newImage = $createInlineImageNode($cloneInlineImagePayload(imageNode));
  const { sourceCellKey } = $removeInlineImageWithCleanup(imageNode);
  const targetCellKey = $appendInlineImageToCell(newImage, targetCellNode);

  return {
    newImage,
    sourceCellKey,
    targetCellKey,
  };
}

/** @param {ReturnType<typeof $resolveInlineImageDropTarget>} dropTarget */
export function $moveInlineImageToDropTarget(editor, imageKey, dropTarget) {
  const imageNode = $getNodeByKey(imageKey);
  if (!$isInlineImageNode(imageNode) || !dropTarget) {
    return null;
  }

  if (dropTarget.type === 'cell') {
    const cellNode = $getNearestNodeFromDOMNode(dropTarget.dom);
    if (!$isTableCellNode(cellNode)) return null;
    return $moveInlineImageToTableCell(imageKey, cellNode);
  }

  const parent = imageNode.getParent();

  if (dropTarget.type === 'paragraph' && parent === dropTarget.node) {
    return {
      newImage: imageNode,
      targetCellKey: null,
      sourceCellKey: null,
    };
  }

  const payload = $captureInlineImageDisplaySize(editor, imageNode);
  const { sourceCellKey } = $removeInlineImageWithCleanup(imageNode);
  const newImage = $createInlineImageNode(payload);
  const result = $insertInlineImageAtDropTarget(newImage, dropTarget);
  if (!result) return null;

  return {
    ...result,
    sourceCellKey,
  };
}
