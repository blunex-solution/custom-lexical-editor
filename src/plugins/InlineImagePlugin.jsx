/**
 * 인라인 이미지 드래그·드롭 — 표 셀 ↔ 본문
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import {
  COMMAND_PRIORITY_HIGH,
  DRAGOVER_COMMAND,
  DROP_COMMAND,
} from 'lexical';
import { useEffect, useRef } from 'react';

import {
  $moveInlineImageToDropTarget,
  $resolveInlineImageDropTarget,
  POL_INLINE_IMAGE_DRAG_TYPE,
  resolveDropDomTarget,
} from '../utils/InlineImageMove';
import {
  getActiveInlineImageDragKey,
  setActiveInlineImageDragKey,
} from '../utils/InlineImageDragState';
import { scheduleFitInlineImageToTableCell } from '../utils/TableImageFit';
import { $syncTableRowHeightFromCellDom } from '../utils/TableRowFit';

const TABLE_DROP_TARGET_CLASS = 'pol-lex-table-cell-image-drop-target';
const BLOCK_DROP_TARGET_CLASS = 'pol-lex-inline-image-drop-target';

export default function InlineImagePlugin() {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const dropTargetRef = useRef(null);

  useEffect(() => {
    const root = editor.getRootElement();
    if (!root || !isEditable) return undefined;

    const clearDropHighlight = () => {
      if (dropTargetRef.current) {
        dropTargetRef.current.classList.remove(TABLE_DROP_TARGET_CLASS);
        dropTargetRef.current.classList.remove(BLOCK_DROP_TARGET_CLASS);
        dropTargetRef.current = null;
      }
    };

    const highlightDropTarget = (dropTarget) => {
      if (!dropTarget?.dom) {
        clearDropHighlight();
        return;
      }
      if (dropTargetRef.current === dropTarget.dom) return;
      clearDropHighlight();
      dropTarget.dom.classList.add(
        dropTarget.type === 'cell'
          ? TABLE_DROP_TARGET_CLASS
          : BLOCK_DROP_TARGET_CLASS
      );
      dropTargetRef.current = dropTarget.dom;
    };

    const handleDragOver = (event) => {
      if (!event.dataTransfer?.types.includes(POL_INLINE_IMAGE_DRAG_TYPE)) {
        return false;
      }

      const draggingKey =
        getActiveInlineImageDragKey() ||
        event.dataTransfer.getData(POL_INLINE_IMAGE_DRAG_TYPE);

      const domTarget = resolveDropDomTarget(
        editor,
        event.clientX,
        event.clientY,
        event.target,
        draggingKey
      );

      const dropTarget = $resolveInlineImageDropTarget(
        editor,
        event.clientX,
        event.clientY,
        domTarget,
        draggingKey
      );

      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';

      if (!dropTarget) {
        clearDropHighlight();
        return true;
      }

      if (dropTarget.type === 'append-root') {
        clearDropHighlight();
        return true;
      }

      highlightDropTarget(dropTarget);
      return true;
    };

    const handleDrop = (event) => {
      const nodeKey =
        getActiveInlineImageDragKey() ||
        event.dataTransfer?.getData(POL_INLINE_IMAGE_DRAG_TYPE);
      clearDropHighlight();
      if (!nodeKey) return false;

      const domTarget = resolveDropDomTarget(
        editor,
        event.clientX,
        event.clientY,
        event.target,
        nodeKey
      );

      const dropTarget = $resolveInlineImageDropTarget(
        editor,
        event.clientX,
        event.clientY,
        domTarget,
        nodeKey
      );
      if (!dropTarget) return false;

      event.preventDefault();
      event.stopPropagation();

      editor.update(() => {
        const result = $moveInlineImageToDropTarget(editor, nodeKey, dropTarget);
        if (!result?.newImage) return;

        if (result.targetCellKey) {
          scheduleFitInlineImageToTableCell(editor, result.newImage.getKey(), { force: true });
        } else if (result.sourceCellKey) {
          $syncTableRowHeightFromCellDom(editor, result.sourceCellKey);
        }
      });

      setActiveInlineImageDragKey(null);
      return true;
    };

    const handleDragEnd = () => {
      setActiveInlineImageDragKey(null);
      clearDropHighlight();
    };

    const unregisterDragOver = editor.registerCommand(
      DRAGOVER_COMMAND,
      handleDragOver,
      COMMAND_PRIORITY_HIGH
    );
    const unregisterDrop = editor.registerCommand(
      DROP_COMMAND,
      handleDrop,
      COMMAND_PRIORITY_HIGH
    );

    root.addEventListener('dragover', handleDragOver, true);
    root.addEventListener('drop', handleDrop, true);
    root.addEventListener('dragend', handleDragEnd, true);

    return () => {
      unregisterDragOver();
      unregisterDrop();
      root.removeEventListener('dragover', handleDragOver, true);
      root.removeEventListener('drop', handleDrop, true);
      root.removeEventListener('dragend', handleDragEnd, true);
      clearDropHighlight();
      setActiveInlineImageDragKey(null);
    };
  }, [editor, isEditable]);

  return null;
}
