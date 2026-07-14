/**
 * 인라인 이미지 포인터 드래그 (document 레벨 — React 리렌더와 무관)
 */
import { $getNodeByKey } from 'lexical';

import { focusEditorIfAppropriate } from './EditorFocus';
import { setActiveInlineImageDragKey } from './InlineImageDragState';
import {
  $moveInlineImageAtPoint,
  $resolveInlineImageDropTarget,
  resolveDropDomTarget,
} from './InlineImageMove';
import { $isInlineImageNode } from '../nodes/InlineImageNode';
import { scheduleFitInlineImageToTableCell } from './TableImageFit';
import { $syncTableRowHeightForLexicalNode } from './TableRowFit';

const TABLE_DROP_CLASS = 'pol-lex-table-cell-image-drop-target';
const BLOCK_DROP_CLASS = 'pol-lex-inline-image-drop-target';
const DRAG_THRESHOLD = 5;

let activeDrag = null;
let highlightedEl = null;

function clearHighlight() {
  if (highlightedEl) {
    highlightedEl.classList.remove(TABLE_DROP_CLASS);
    highlightedEl.classList.remove(BLOCK_DROP_CLASS);
    highlightedEl = null;
  }
}

function applyHighlight(dropTarget) {
  if (!dropTarget?.dom) {
    clearHighlight();
    return;
  }
  if (highlightedEl === dropTarget.dom) return;
  clearHighlight();
  dropTarget.dom.classList.add(
    dropTarget.type === 'cell' ? TABLE_DROP_CLASS : BLOCK_DROP_CLASS
  );
  highlightedEl = dropTarget.dom;
}

function cleanupDrag() {
  clearHighlight();
  setActiveInlineImageDragKey(null);
  activeDrag?.wrapEl?.classList.remove('is-dragging');
  activeDrag = null;
}

function onDocumentPointerMove(event) {
  if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;

  const dx = Math.abs(event.clientX - activeDrag.startX);
  const dy = Math.abs(event.clientY - activeDrag.startY);
  if (!activeDrag.active) {
    if (dx + dy < DRAG_THRESHOLD) return;
    activeDrag.active = true;
    activeDrag.wrapEl?.classList.add('is-dragging');
    setActiveInlineImageDragKey(activeDrag.nodeKey);
  }

  event.preventDefault();

  const domTarget = resolveDropDomTarget(
    activeDrag.editor,
    event.clientX,
    event.clientY,
    event.target,
    activeDrag.nodeKey
  );
  let dropTarget = null;
  activeDrag.editor.getEditorState().read(() => {
    dropTarget = $resolveInlineImageDropTarget(
      activeDrag.editor,
      event.clientX,
      event.clientY,
      domTarget,
      activeDrag.nodeKey
    );
  });
  applyHighlight(dropTarget);
}

function onDocumentPointerEnd(event) {
  if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;

  document.removeEventListener('pointermove', onDocumentPointerMove, true);
  document.removeEventListener('pointerup', onDocumentPointerEnd, true);
  document.removeEventListener('pointercancel', onDocumentPointerEnd, true);

  const drag = activeDrag;
  cleanupDrag();

  if (!drag.active) return;

  drag.editor.update(() => {
    const result = $moveInlineImageAtPoint(
      drag.editor,
      drag.nodeKey,
      event.clientX,
      event.clientY,
      event.target
    );
    if (!result?.newImage) return;

    if (result.targetCellKey) {
      // 이미지 크기에 맞춰 대상 셀을 키우지 않음
      scheduleFitInlineImageToTableCell(drag.editor, result.newImage.getKey(), { force: true });
    } else if (result.sourceCellKey) {
      const sourceCell = $getNodeByKey(result.sourceCellKey);
      if (sourceCell) {
        $syncTableRowHeightForLexicalNode(drag.editor, sourceCell);
      }
    }
  });

  focusEditorIfAppropriate(drag.editor);
}

/** @param {import('lexical').LexicalEditor} editor */
export function startInlineImagePointerDrag(editor, nodeKey, event, wrapEl) {
  if (event.button !== 0) return;

  let canDrag = false;
  editor.getEditorState().read(() => {
    const node = $getNodeByKey(nodeKey);
    canDrag = $isInlineImageNode(node);
  });
  if (!canDrag) return;

  if (activeDrag) cleanupDrag();

  event.preventDefault();
  event.stopPropagation();

  activeDrag = {
    editor,
    nodeKey,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    active: false,
    wrapEl,
  };

  document.addEventListener('pointermove', onDocumentPointerMove, true);
  document.addEventListener('pointerup', onDocumentPointerEnd, true);
  document.addEventListener('pointercancel', onDocumentPointerEnd, true);
}

export function cancelInlineImagePointerDrag() {
  if (!activeDrag) return;
  document.removeEventListener('pointermove', onDocumentPointerMove, true);
  document.removeEventListener('pointerup', onDocumentPointerEnd, true);
  document.removeEventListener('pointercancel', onDocumentPointerEnd, true);
  cleanupDrag();
}
