/**
 * 양식 추가·기안 본문 — 빈 영역 클릭 시에만 커서 보정 (Lexical caret API)
 */
import { caretFromPoint } from '@lexical/clipboard';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getChildCaretAtIndex,
  $getCollapsedCaretRange,
  $getNearestNodeFromDOMNode,
  $getTextPointCaret,
  $isElementNode,
  $isTextNode,
  $setSelectionFromCaretRange,
} from 'lexical';
import { focusEditorIfAppropriate, isExternalFormEditorInputFocused } from '../utils/EditorFocus';
import { useEffect, useRef } from 'react';

const FORM_EDITOR_SELECTOR = '.approval-form-editor-page, .draft-document-canvas';
const IGNORE_SELECTOR =
  '.pol-lex-table-block-control, .pol-lex-form-block-control, .pol-lex-layout-resize-gutter, .pol-template-field-checkbox, .pol-template-field-delete, .TableCellResizer__resizer, .pol-template-approval-line-resize-corner, .table-cell-action-button, .pol-lex-draggable-menu, .pol-lex-draggable-picker, .pol-lex-inline-image-wrap, .pol-lex-inline-image-align-btn, .pol-lex-inline-image-drag-handle, .pol-lex-image-resizer, .pol-lex-image-resizer__handle, .pol-lex-inline-image';
const DRAG_THRESHOLD_PX = 5;

function isFormEditorRoot(root) {
  return root instanceof HTMLElement && !!root.closest(FORM_EDITOR_SELECTOR);
}

function shouldIgnoreTarget(target) {
  return target instanceof HTMLElement && !!target.closest(IGNORE_SELECTOR);
}

function isTableCellTarget(target) {
  return target instanceof HTMLElement && !!target.closest('td, th');
}

function isLayoutItemTarget(target) {
  return target instanceof HTMLElement && !!target.closest('.pol-lex-layout-item');
}

function hasNonCollapsedDomSelection() {
  const selection = window.getSelection?.();
  return !!(selection && !selection.isCollapsed);
}

function $placeSelectionAtPoint(editor, clientX, clientY) {
  const root = editor.getRootElement();
  if (!root) {
    return false;
  }

  const hit = caretFromPoint(clientX, clientY);
  if (!hit || !root.contains(hit.node)) {
    return false;
  }

  if (hit.node.nodeType === Node.TEXT_NODE) {
    return false;
  }

  const node = $getNearestNodeFromDOMNode(hit.node);
  if (!node) {
    return false;
  }

  let caret;
  if ($isTextNode(node)) {
    caret = $getTextPointCaret(node, 'next', hit.offset);
  } else if ($isElementNode(node)) {
    caret = $getChildCaretAtIndex(node, hit.offset, 'next');
  } else {
    const parent = node.getParent();
    if (!parent) {
      return false;
    }
    caret = $getChildCaretAtIndex(
      parent,
      node.getIndexWithinParent() + 1,
      'next',
    );
  }

  if (!caret) {
    return false;
  }

  $setSelectionFromCaretRange($getCollapsedCaretRange(caret));
  return true;
}

export default function ParagraphClickPlugin() {
  const [editor] = useLexicalComposerContext();
  const pointerDownRef = useRef(null);
  const isComposingRef = useRef(false);

  useEffect(() => {
    return editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }

      const onCompositionStart = () => {
        isComposingRef.current = true;
      };
      const onCompositionEnd = () => {
        isComposingRef.current = false;
      };

      const onPointerDown = (event) => {
        if (event.button !== 0) {
          pointerDownRef.current = null;
          return;
        }
        pointerDownRef.current = {
          x: event.clientX,
          y: event.clientY,
        };
      };

      const onPointerUp = (event) => {
        if (event.button !== 0) {
          return;
        }
        if (isComposingRef.current) {
          return;
        }
        if (isExternalFormEditorInputFocused(editor)) {
          return;
        }
        if (!isFormEditorRoot(rootElement)) {
          return;
        }
        if (shouldIgnoreTarget(event.target)) {
          return;
        }
        if (isTableCellTarget(event.target) || isLayoutItemTarget(event.target)) {
          return;
        }
        if (event.detail > 1) {
          return;
        }
        if (hasNonCollapsedDomSelection()) {
          return;
        }

        const down = pointerDownRef.current;
        pointerDownRef.current = null;
        if (down) {
          const dx = event.clientX - down.x;
          const dy = event.clientY - down.y;
          if (dx * dx + dy * dy > DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX) {
            return;
          }
        }

        const { clientX, clientY } = event;
        let placed = false;

        editor.update(() => {
          placed = $placeSelectionAtPoint(editor, clientX, clientY);
        });

        if (placed) {
          focusEditorIfAppropriate(editor);
        }
      };

      rootElement.addEventListener('compositionstart', onCompositionStart);
      rootElement.addEventListener('compositionend', onCompositionEnd);
      rootElement.addEventListener('pointerdown', onPointerDown);
      rootElement.addEventListener('pointerup', onPointerUp);
      return () => {
        rootElement.removeEventListener('compositionstart', onCompositionStart);
        rootElement.removeEventListener('compositionend', onCompositionEnd);
        rootElement.removeEventListener('pointerdown', onPointerDown);
        rootElement.removeEventListener('pointerup', onPointerUp);
      };
    });
  }, [editor]);

  return null;
}
