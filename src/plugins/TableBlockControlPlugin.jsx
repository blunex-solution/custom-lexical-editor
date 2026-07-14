/**
 * 표 블록 선택 · 전체 크기 조절 · 이동 핸들
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import { $isTableNode } from '@lexical/table';
import { calculateZoomLevel } from '@lexical/utils';
import { $getNodeByKey, isHTMLElement } from 'lexical';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { getEditorPortalContainer } from '../utils/EditorPortalUtils';
import {
  measureApprovalLineBlockRect,
  resolveApprovalLineBlockFromTarget,
  $setApprovalLineTotalWidth,
} from '../utils/TemplateApprovalLineBlock';
import {
  GetApprovalLineMinTotalWidth,
  GetApprovalLineTotalWidth,
} from '../utils/TemplateApprovalLineSizes';
import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';
import {
  measureTableBlockRect,
  resolveTableBlockFromTarget,
} from '../utils/TableBlockUtils';
import {
  setActiveDragBlockKey,
  tableBlockDragPointerMove,
  tableBlockDragPointerUp,
  getActiveDragBlockKey,
} from './TableBlockDragPlugin';
import { registerUpdateListenerUnlessComposing } from '../utils/EditorComposition';
import { pauseEditorHeavyWork } from '../utils/EditorInteractionGuard';
import { isApplyingTemplateFieldMetaUpdate } from '../utils/TemplateFieldUpdate';
import {
  $ensureTableColWidths,
  $getTableTotalWidth,
  $setTableTotalWidth,
  MIN_COLUMN_WIDTH,
  setPolTableBlockResizeTargetKey,
} from '../utils/TableCellWidth';
import { $readTableExpandableMeta } from '../utils/TableExpandable';
import './TableBlockControlPlugin.css';

const CONTROL_HIT_CLASS = 'pol-lex-table-block-control';

function isControlElement(target) {
  return (
    isHTMLElement(target) &&
    (!!target.closest(`.${CONTROL_HIT_CLASS}`) ||
      !!target.closest('.pol-lex-form-block-control'))
  );
}

/** 표 위 「이동」·핸들까지 포함한 호버 유지 영역 */
function isPointerNearTableControl(event, controlState) {
  if (!controlState?.blockDom) return false;
  const blockRect = controlState.blockDom.getBoundingClientRect();
  const pad = { top: 36, right: 10, bottom: 10, left: 6 };
  return (
    event.clientX >= blockRect.left - pad.left &&
    event.clientX <= blockRect.right + pad.right &&
    event.clientY >= blockRect.top - pad.top &&
    event.clientY <= blockRect.bottom + pad.bottom
  );
}

export default function TableBlockControlPlugin({ onTableSelect }) {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const [control, setControl] = useState(null);
  const [isMoveDragging, setIsMoveDragging] = useState(false);
  const resizeSessionRef = useRef(null);
  const moveSessionRef = useRef(false);
  const controlStateRef = useRef(null);
  const controlHoverRef = useRef(false);
  const portalRef = useRef(document.body);

  useEffect(() => {
    controlStateRef.current = control;
  }, [control]);

  useEffect(() => {
    portalRef.current = getEditorPortalContainer(editor);
  }, [editor]);

  const clearControl = useCallback(() => {
    setControl(null);
  }, []);

  const updateControlRect = useCallback((nextControl) => {
    if (!nextControl?.blockDom) return null;
    if (!document.contains(nextControl.blockDom)) return null;
    const portalEl = getEditorPortalContainer(editor);
    portalRef.current = portalEl;
    const measure =
      nextControl.kind === 'approvalLine'
        ? measureApprovalLineBlockRect
        : measureTableBlockRect;
    const rect = measure(nextControl.blockDom, portalEl);
    if (!rect) return null;
    return {
      ...nextControl,
      rect,
    };
  }, [editor]);

  const resolveBlockFromTarget = useCallback(
    (target, pointerEvent = null) => {
      const tableResolved = resolveTableBlockFromTarget(
        editor,
        target,
        pointerEvent?.clientX,
        pointerEvent?.clientY,
      );
      if (tableResolved) {
        return { ...tableResolved, kind: 'table' };
      }
      const approvalResolved = resolveApprovalLineBlockFromTarget(editor, target);
      if (approvalResolved) {
        return approvalResolved;
      }
      return null;
    },
    [editor],
  );

  const showControlForTarget = useCallback(
    (target, pinned = false, pointerEvent = null) => {
      const resolved = resolveBlockFromTarget(target, pointerEvent);
      if (!resolved) {
        if (controlHoverRef.current) return;
        if (
          pointerEvent &&
          isPointerNearTableControl(pointerEvent, controlStateRef.current)
        ) {
          return;
        }
        if (controlStateRef.current?.pinned) return;
        if (!pinned) clearControl();
        return;
      }

      const keepPinned =
        pinned ||
        (controlStateRef.current?.pinned &&
          controlStateRef.current.blockNodeKey === resolved.blockNodeKey);

      const next = updateControlRect({
        ...resolved,
        pinned: keepPinned,
      });
      if (next) {
        setControl(next);
      }
    },
    [clearControl, resolveBlockFromTarget, updateControlRect],
  );

  useEffect(() => {
    if (!isEditable) return undefined;

    let hoverRaf = 0;
    let pendingHoverEvent = null;

    const runHoverPointerMove = (event) => {
      if (resizeSessionRef.current || moveSessionRef.current) return;
      if (isControlElement(event.target)) return;
      if (isPointerNearTableControl(event, controlStateRef.current)) return;
      showControlForTarget(event.target, false, event);
    };

    const onPointerMove = (event) => {
      pendingHoverEvent = event;
      if (hoverRaf) return;
      hoverRaf = requestAnimationFrame(() => {
        hoverRaf = 0;
        const nextEvent = pendingHoverEvent;
        pendingHoverEvent = null;
        if (!nextEvent) return;
        runHoverPointerMove(nextEvent);
      });
    };

    const onPointerDown = (event) => {
      if (isControlElement(event.target)) return;

      const resolved = resolveBlockFromTarget(event.target, event);
      if (!resolved) {
        if (
          !controlHoverRef.current &&
          !isPointerNearTableControl(event, controlStateRef.current)
        ) {
          clearControl();
        }
        return;
      }

      const next = updateControlRect({ ...resolved, pinned: true });
      if (next) {
        setControl(next);
        notifyTableSelect({ ...next, kind: 'table' });
      }
    };

    const removeRootListener = editor.registerRootListener((rootElement) => {
      if (!rootElement) return undefined;
      rootElement.addEventListener('pointermove', onPointerMove, true);
      rootElement.addEventListener('pointerdown', onPointerDown, true);
      return () => {
        rootElement.removeEventListener('pointermove', onPointerMove, true);
        rootElement.removeEventListener('pointerdown', onPointerDown, true);
      };
    });

    const onWindowChange = () => {
      setControl((prev) => {
        if (!prev?.blockDom) return prev;
        return updateControlRect(prev);
      });
    };
    window.addEventListener('scroll', onWindowChange, true);
    window.addEventListener('resize', onWindowChange);

    return () => {
      removeRootListener();
      if (hoverRaf) {
        cancelAnimationFrame(hoverRaf);
      }
      window.removeEventListener('scroll', onWindowChange, true);
      window.removeEventListener('resize', onWindowChange);
    };
  }, [
    clearControl,
    editor,
    isEditable,
    showControlForTarget,
    updateControlRect,
  ]);

  useEffect(() => {
    if (!control?.blockDom) return undefined;

    const sync = () => {
      if (moveSessionRef.current) {
        return;
      }
      setControl((prev) => {
        if (!prev?.blockDom) return prev;
        return updateControlRect(prev);
      });
    };

    const observer = new ResizeObserver(sync);
    observer.observe(control.blockDom);

    return () => {
      observer.disconnect();
    };
  }, [control?.blockDom, updateControlRect]);

  useEffect(() => {
    return registerUpdateListenerUnlessComposing(editor, () => {
      if (isApplyingTemplateFieldMetaUpdate()) {
        return;
      }
      if (moveSessionRef.current || getActiveDragBlockKey()) {
        return;
      }
      setControl((prev) => {
        if (!prev?.pinned || !prev?.blockDom) return prev;
        if (!document.contains(prev.blockDom)) {
          return null;
        }
        return updateControlRect(prev);
      });
    });
  }, [editor, updateControlRect]);

  const notifyTableSelect = useCallback(
    (controlState) => {
      if (!onTableSelect || controlState?.kind !== 'table' || !controlState.tableNodeKey) {
        return;
      }
      editor.getEditorState().read(() => {
        const tableNode = $getNodeByKey(controlState.tableNodeKey);
        if ($isTableNode(tableNode)) {
          onTableSelect($readTableExpandableMeta(tableNode, editor));
        }
      });
    },
    [editor, onTableSelect],
  );

  const pinControl = useCallback(() => {
    setControl((prev) => {
      if (!prev) {
        return prev;
      }
      const next = { ...prev, pinned: true };
      notifyTableSelect(next);
      return next;
    });
  }, [notifyTableSelect]);

  const startMovePointer = useCallback(
    (event) => {
      if (!control || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      pinControl();

      const blockKey = control.blockNodeKey;
      setActiveDragBlockKey(blockKey);
      moveSessionRef.current = true;
      setIsMoveDragging(true);
      const resumeHeavyWork = pauseEditorHeavyWork(editor);
      document.body.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';

      const moveHandle =
        event.currentTarget instanceof HTMLElement
          ? event.currentTarget
          : null;
      const pointerId = event.pointerId;
      if (moveHandle && typeof pointerId === 'number') {
        try {
          moveHandle.setPointerCapture(pointerId);
        } catch {
          /* ignore */
        }
      }

      tableBlockDragPointerMove(event.clientX, event.clientY);

      const endMove = () => {
        moveSessionRef.current = false;
        setIsMoveDragging(false);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        tableBlockDragPointerUp();
        setTimeout(() => {
          resumeHeavyWork();
        }, 480);
        if (moveHandle && typeof pointerId === 'number') {
          try {
            moveHandle.releasePointerCapture(pointerId);
          } catch {
            /* ignore */
          }
        }
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', endMove);
        document.removeEventListener('pointercancel', endMove);
        setControl((prev) => (prev ? updateControlRect(prev) : prev));
      };

      const onPointerMove = (moveEvent) => {
        if (!moveSessionRef.current) return;
        moveEvent.preventDefault();
        tableBlockDragPointerMove(moveEvent.clientX, moveEvent.clientY);
      };

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', endMove);
      document.addEventListener('pointercancel', endMove);
    },
    [control, editor, pinControl, updateControlRect],
  );

  const startResize = useCallback(
    (event) => {
      if (!control) return;
      event.preventDefault();
      event.stopPropagation();
      pinControl();

      const resizeHandle =
        event.currentTarget instanceof HTMLElement
          ? event.currentTarget
          : null;
      const pointerId = event.pointerId;
      if (resizeHandle && typeof pointerId === 'number') {
        try {
          resizeHandle.setPointerCapture(pointerId);
        } catch {
          /* ignore */
        }
      }

      let startTotalWidth = 0;
      let minTotal = 0;
      let isApprovalLine = control.kind === 'approvalLine';

      editor.update(() => {
        if (isApprovalLine) {
          const lineNode = $getNodeByKey(control.contentNodeKey);
          if (!$isTemplateApprovalLineNode(lineNode)) {
            return;
          }
          startTotalWidth = GetApprovalLineTotalWidth({
            labelWidth: lineNode.getLabelWidth(),
            approverColWidths: lineNode.getApproverColWidths(),
          });
          minTotal = GetApprovalLineMinTotalWidth(lineNode.getMaxApprovers());
          return;
        }

        const tableNode = $getNodeByKey(control.tableNodeKey);
        if (!$isTableNode(tableNode)) return;
        const columnCount = tableNode.getColumnCount();
        $ensureTableColWidths(tableNode, editor);
        startTotalWidth = $getTableTotalWidth(tableNode, editor);
        minTotal = MIN_COLUMN_WIDTH * columnCount;
      });

      if (!startTotalWidth) return;

      const zoom = calculateZoomLevel(event.currentTarget);
      if (!isApprovalLine) {
        setPolTableBlockResizeTargetKey(control.tableNodeKey);
      }
      resizeSessionRef.current = {
        kind: isApprovalLine ? 'approvalLine' : 'table',
        contentNodeKey: isApprovalLine
          ? control.contentNodeKey
          : control.tableNodeKey,
        startX: event.clientX,
        startTotalWidth,
        minTotal,
        zoom,
      };
      const resumeHeavyWork = pauseEditorHeavyWork(editor);

      let resizeRaf = 0;
      let pendingTotalWidth = null;

      const onPointerMove = (moveEvent) => {
        const session = resizeSessionRef.current;
        if (!session) return;
        moveEvent.preventDefault();
        const delta = (moveEvent.clientX - session.startX) / session.zoom;
        pendingTotalWidth = Math.max(
          session.minTotal,
          session.startTotalWidth + delta,
        );
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          const nextTotal = pendingTotalWidth;
          if (nextTotal == null) return;
          editor.update(() => {
            if (session.kind === 'approvalLine') {
              const lineNode = $getNodeByKey(session.contentNodeKey);
              if ($isTemplateApprovalLineNode(lineNode)) {
                $setApprovalLineTotalWidth(lineNode, nextTotal);
              }
              return;
            }
            const tableNode = $getNodeByKey(session.contentNodeKey);
            if ($isTableNode(tableNode)) {
              $setTableTotalWidth(tableNode, nextTotal, editor);
            }
          });
        });
      };

      const onPointerUp = () => {
        resizeSessionRef.current = null;
        resumeHeavyWork();
        if (resizeRaf) {
          cancelAnimationFrame(resizeRaf);
        }
        setPolTableBlockResizeTargetKey(null);
        if (resizeHandle && typeof pointerId === 'number') {
          try {
            resizeHandle.releasePointerCapture(pointerId);
          } catch {
            /* ignore */
          }
        }
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
        setControl((prev) => (prev ? updateControlRect(prev) : prev));
      };

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
      document.addEventListener('pointercancel', onPointerUp);
    },
    [control, editor, pinControl, updateControlRect],
  );

  if (!isEditable || !control?.rect) {
    return null;
  }

  const { rect, pinned, isNestedTable, kind } = control;
  const isApprovalLine = kind === 'approvalLine';

  return createPortal(
    <div
      className={`${CONTROL_HIT_CLASS}${
        pinned ? ` ${CONTROL_HIT_CLASS}--pinned` : ''
      }${isMoveDragging ? ` ${CONTROL_HIT_CLASS}--dragging` : ''}${
        isNestedTable ? ` ${CONTROL_HIT_CLASS}--nested` : ''
      }${isApprovalLine ? ` ${CONTROL_HIT_CLASS}--approval-line` : ''}`}
      style={{
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      }}
      onPointerEnter={() => {
        controlHoverRef.current = true;
      }}
      onPointerLeave={() => {
        controlHoverRef.current = false;
      }}
    >
      <div className={`${CONTROL_HIT_CLASS}__frame`} aria-hidden />
      <button
        type="button"
        className={`${CONTROL_HIT_CLASS}__move`}
        title={
          isNestedTable
            ? '셀 안 표 이동 (같은 셀·다른 셀·본문으로 드래그)'
            : isApprovalLine
              ? '결재선 이동 (위·아래·옆으로 드래그)'
              : '표 이동 (위·아래·옆으로 드래그)'
        }
        onPointerDown={startMovePointer}
      >
        이동
      </button>
      <div
        className={`${CONTROL_HIT_CLASS}__resize`}
        title={isApprovalLine ? '결재선 전체 너비 조절' : '표 전체 너비 조절'}
        onPointerDown={startResize}
        role="presentation"
      />
      <button
        type="button"
        className={`${CONTROL_HIT_CLASS}__hint`}
        onPointerDown={(event) => {
          event.stopPropagation();
          pinControl();
        }}
        title={isApprovalLine ? '결재선 선택 고정' : '표 선택 고정'}
      >
        {pinned
          ? isApprovalLine
            ? '결재선 선택됨'
            : '표 선택됨'
          : isApprovalLine
            ? '결재선 클릭하여 선택'
            : '표 클릭하여 선택'}
      </button>
    </div>,
    portalRef.current,
  );
}
