/**
 * 양식 블록(기타 메뉴·로고+제목) — 선택 표시 · 삭제
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import { mergeRegister } from '@lexical/utils';
import { COMMAND_PRIORITY_LOW, SELECTION_CHANGE_COMMAND } from 'lexical';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  registerUpdateListenerUnlessComposing,
  isEditorComposing,
} from '../utils/EditorComposition';
import { pauseEditorHeavyWork } from '../utils/EditorInteractionGuard';
import { getActiveDragBlockKey } from './TableBlockDragPlugin';
import { isExternalFormEditorInputFocused } from '../utils/EditorFocus';
import {
  getEditorPortalContainer,
  measureBlockDomInPortalForOverlay,
} from '../utils/EditorPortalUtils';
import {
  deleteFormBlockFromDom,
  findFormBlockFromEditor,
  FORM_BLOCK_CONTROL_CLASS,
  hydrateFormBlockDomAttributes,
  setFormBlockSelected,
} from '../utils/FormBlockControl';
import {
  applySplitRatioToDom,
  commitSplitRatio,
  isSplittableFormBlock,
  ratioFromPointerOnTarget,
  readSplitRatio,
} from '../utils/LayoutSplitActions';
import './FormBlockControlPlugin.css';

export default function FormBlockControlPlugin() {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const [control, setControl] = useState(null);
  const [splitRatio, setSplitRatio] = useState(2 / 3);
  const [isSplitDragging, setIsSplitDragging] = useState(false);
  const controlRef = useRef(null);
  const splitDragRef = useRef(false);
  const portalRef = useRef(document.body);

  useEffect(() => {
    controlRef.current = control;
  }, [control]);

  const clearControl = useCallback(() => {
    if (controlRef.current?.blockEl) {
      setFormBlockSelected(controlRef.current.blockEl, false);
    }
    setControl(null);
  }, []);

  const buildControl = useCallback(
    (blockInfo) => {
      if (!blockInfo?.el) {
        return null;
      }
      const portal = getEditorPortalContainer(editor);
      portalRef.current = portal;
      const rect = measureBlockDomInPortalForOverlay(blockInfo.el, portal);
      if (!rect) {
        return null;
      }
      return {
        ...blockInfo,
        rect,
      };
    },
    [editor],
  );

  const syncControl = useCallback(() => {
    if (
      getActiveDragBlockKey() ||
      splitDragRef.current ||
      isEditorComposing(editor) ||
      isExternalFormEditorInputFocused(editor)
    ) {
      return;
    }

    const blockInfo = findFormBlockFromEditor(editor);
    if (!blockInfo) {
      clearControl();
      return;
    }

    if (controlRef.current?.blockEl && controlRef.current.blockEl !== blockInfo.el) {
      setFormBlockSelected(controlRef.current.blockEl, false);
    }

    setFormBlockSelected(blockInfo.el, true);
    const next = buildControl(blockInfo);
    if (next) {
      setControl(next);
      if (isSplittableFormBlock(next)) {
        setSplitRatio(readSplitRatio(next.el));
      }
    }
  }, [buildControl, clearControl, editor]);

  const startSplitResize = useCallback(
    (event) => {
      const current = controlRef.current;
      if (!current?.el || !isSplittableFormBlock(current)) {
        return;
      }
      if (event.button !== 0) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const blockEl = current.el;
      const handle =
        event.currentTarget instanceof HTMLElement
          ? event.currentTarget
          : null;
      const pointerId = event.pointerId;

      splitDragRef.current = true;
      setIsSplitDragging(true);
      const resumeHeavyWork = pauseEditorHeavyWork(editor);
      blockEl.classList.add('pol-lex-layout-container--resizing');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      if (handle && typeof pointerId === 'number') {
        try {
          handle.setPointerCapture(pointerId);
          handle.classList.add('is-dragging');
        } catch {
          /* ignore */
        }
      }

      let splitRaf = 0;
      let pendingRatio = null;

      const onPointerMove = (moveEvent) => {
        if (!splitDragRef.current) return;
        moveEvent.preventDefault();
        pendingRatio = ratioFromPointerOnTarget(blockEl, moveEvent.clientX);
        if (splitRaf) return;
        splitRaf = requestAnimationFrame(() => {
          splitRaf = 0;
          if (!splitDragRef.current || pendingRatio == null) return;
          const ratio = pendingRatio;
          applySplitRatioToDom(blockEl, ratio);
          setSplitRatio(ratio);
        });
      };

      const endSplit = () => {
        if (!splitDragRef.current) return;
        splitDragRef.current = false;
        setIsSplitDragging(false);
        resumeHeavyWork();
        if (splitRaf) {
          cancelAnimationFrame(splitRaf);
        }
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        blockEl.classList.remove('pol-lex-layout-container--resizing');

        if (handle) {
          handle.classList.remove('is-dragging');
          if (typeof pointerId === 'number') {
            try {
              handle.releasePointerCapture(pointerId);
            } catch {
              /* ignore */
            }
          }
        }

        const ratio = readSplitRatio(blockEl);
        commitSplitRatio(editor, blockEl, ratio);
        setSplitRatio(ratio);
        setControl((prev) => {
          if (!prev?.blockEl) return prev;
          const next = buildControl(prev);
          return next || prev;
        });

        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', endSplit);
        document.removeEventListener('pointercancel', endSplit);
      };

      onPointerMove(event);
      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', endSplit);
      document.addEventListener('pointercancel', endSplit);
    },
    [buildControl, editor],
  );

  const handleDelete = useCallback(() => {
    const current = controlRef.current;
    if (!current) {
      return;
    }
    if (
      !window.confirm(`「${current.label}」 블록을 삭제하시겠습니까?`)
    ) {
      return;
    }
    deleteFormBlockFromDom(editor, current);
    clearControl();
  }, [clearControl, editor]);

  useEffect(() => {
    if (!isEditable) {
      return undefined;
    }

    portalRef.current = getEditorPortalContainer(editor);

    const scanBlocks = () => {
      hydrateFormBlockDomAttributes(editor);
      syncControl();
    };

    queueMicrotask(scanBlocks);

    return mergeRegister(
      editor.registerRootListener(() => {
        queueMicrotask(scanBlocks);
      }),
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        () => {
          syncControl();
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
      registerUpdateListenerUnlessComposing(editor, syncControl),
    );
  }, [editor, isEditable, syncControl]);

  useEffect(() => {
    if (!control?.blockEl) {
      return undefined;
    }

    const syncRect = () => {
      setControl((prev) => {
        if (!prev?.blockEl || !document.contains(prev.blockEl)) {
          return null;
        }
        const next = buildControl(prev);
        return next || null;
      });
    };

    const observer = new ResizeObserver(syncRect);
    observer.observe(control.blockEl);

    const scrollParent = portalRef.current?.closest('.pol-lexical-inner');
    scrollParent?.addEventListener('scroll', syncRect, { passive: true });
    window.addEventListener('resize', syncRect, { passive: true });

    return () => {
      observer.disconnect();
      scrollParent?.removeEventListener('scroll', syncRect);
      window.removeEventListener('resize', syncRect);
    };
  }, [buildControl, control?.blockEl]);

  if (!isEditable || !control?.rect) {
    return null;
  }

  const { rect, label } = control;
  const splittable = isSplittableFormBlock(control);
  const splitPercent = Math.round(splitRatio * 1000) / 10;

  return createPortal(
    <div
      className={`${FORM_BLOCK_CONTROL_CLASS} ${FORM_BLOCK_CONTROL_CLASS}--pinned${
        isSplitDragging ? ` ${FORM_BLOCK_CONTROL_CLASS}--split-dragging` : ''
      }`}
      style={{
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      }}
    >
      <div className={`${FORM_BLOCK_CONTROL_CLASS}__frame`} aria-hidden />
      <span className={`${FORM_BLOCK_CONTROL_CLASS}__label`}>{label}</span>
      {splittable ? (
        <>
          <div
            className={`${FORM_BLOCK_CONTROL_CLASS}__split${
              isSplitDragging ? ' is-dragging' : ''
            }`}
            style={{ left: `${splitRatio * 100}%` }}
            title="드래그하여 글·표 영역 비율 조절"
            role="separator"
            aria-orientation="vertical"
            aria-valuenow={splitPercent}
            aria-valuemin={30}
            aria-valuemax={70}
            onPointerDown={startSplitResize}
          />
          <span className={`${FORM_BLOCK_CONTROL_CLASS}__split-hint`}>
            글 {splitPercent}% · 표 {Math.round((1 - splitRatio) * 1000) / 10}%
          </span>
        </>
      ) : null}
      <button
        type="button"
        className={`${FORM_BLOCK_CONTROL_CLASS}__delete`}
        title={`${label} 블록 삭제`}
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={handleDelete}
      >
        삭제
      </button>
    </div>,
    portalRef.current,
  );
}
