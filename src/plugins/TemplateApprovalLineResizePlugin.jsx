/**
 * 결재선 표 — 셀 열·행·전체(모서리) 크기 조절
 */
import './TableCellResizerPlugin.css';
import './TemplateApprovalLineResizePlugin.css';

import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import { calculateZoomLevel } from '@lexical/utils';
import {
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  isHTMLElement,
} from 'lexical';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  clipResizerZone,
  documentRectToPortalLocal,
  getEditorPortalContainer,
  isPageCanvasPortal,
} from '../utils/EditorPortalUtils';
import { usePolDraftMode } from '../context/EditorModeContext';
import {
  GetApprovalLineCellMeta,
  GetApprovalLineMinTotalHeight,
  GetApprovalLineMinTotalWidth,
  GetApprovalLineTotalHeight,
  GetApprovalLineTotalWidth,
  getApprovalLineResizeModeAtPoint,
  getApprovalLineTableCornerAtPoint,
  MIN_APPROVAL_LINE_APPROVER_COL_WIDTH,
  MIN_APPROVAL_LINE_HEADER_HEIGHT,
  MIN_APPROVAL_LINE_LABEL_WIDTH,
  MIN_APPROVAL_LINE_SIGN_HEIGHT,
  MIN_APPROVAL_LINE_EXTRA_ROW_HEIGHT,
  ScaleApprovalLineSizes,
  resolveApprovalLineRowHeightKind,
  resolveApprovalLineColResizeKind,
} from '../utils/TemplateApprovalLineSizes';
import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';

const ACTIVE_RESIZER_COLOR = '#76b6ff';
const RESIZE_EDGE_ZONE = 12;
const CORNER_HANDLE_SIZE = 14;

function buildResizerStyle(portalEl, top, left, width, height, extra = {}) {
  const clipped = clipResizerZone(portalEl, top, left, width, height);
  if (!clipped) {
    return null;
  }
  return {
    position: 'absolute',
    top: `${clipped.top}px`,
    left: `${clipped.left}px`,
    width: `${clipped.width}px`,
    height: `${clipped.height}px`,
    ...extra,
  };
}

function resolveApprovalLineNodeKey(editor, table) {
  let nodeKey = table.getAttribute('data-template-approval-line-node-key');
  if (nodeKey) {
    return nodeKey;
  }

  editor.getEditorState().read(() => {
    const candidates = [
      table.closest('.pol-template-approval-line-field-host'),
      table.closest('.pol-template-field--approvalLine'),
      table,
    ].filter(Boolean);

    for (const host of candidates) {
      const node = $getNearestNodeFromDOMNode(host);
      if ($isTemplateApprovalLineNode(node)) {
        nodeKey = node.getKey();
        break;
      }
    }
  });

  return nodeKey;
}

function ApprovalLineResizer({ editor, portalEl }) {
  const resizerRef = useRef(null);
  const activeTargetRef = useRef(null);
  const dragStartRef = useRef(null);
  const tableRectRef = useRef(null);

  const [activeTarget, setActiveTarget] = useState(null);
  const [hoveredDirection, setHoveredDirection] = useState(null);
  const [draggingDirection, setDraggingDirection] = useState(null);

  const resetState = useCallback(() => {
    activeTargetRef.current = null;
    setActiveTarget(null);
    setHoveredDirection(null);
    setDraggingDirection(null);
    dragStartRef.current = null;
    tableRectRef.current = null;
  }, []);

  useEffect(() => {
    activeTargetRef.current = activeTarget;
  }, [activeTarget]);

  const applyCellResize = useCallback(
    (nodeKey, patch) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isTemplateApprovalLineNode(node)) {
          return;
        }
        if (patch.labelWidth != null) {
          node.setLabelWidth(patch.labelWidth);
        }
        if (patch.approverColIndex != null && patch.approverColWidth != null) {
          node.setApproverColWidth(patch.approverColIndex, patch.approverColWidth);
        }
        if (patch.headerHeight != null) {
          node.setHeaderHeight(patch.headerHeight);
        }
        if (patch.signHeight != null) {
          node.setSignHeight(patch.signHeight);
        }
        if (patch.extraRowHeight != null) {
          node.setExtraRowHeight(patch.extraRowHeight);
        }
      });
    },
    [editor],
  );

  const applyWholeResize = useCallback(
    (nodeKey, sizes) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isTemplateApprovalLineNode(node)) {
          return;
        }
        node.setApprovalLineSizes(sizes);
      });
    },
    [editor],
  );

  const beginCornerResize = useCallback(
    (event, table) => {
      event.preventDefault();
      event.stopPropagation();

      const nodeKey = resolveApprovalLineNodeKey(editor, table);
      if (!nodeKey) {
        return;
      }

      const target = { kind: 'corner', table };
      activeTargetRef.current = target;
      setActiveTarget(target);
      setHoveredDirection('corner');
      setDraggingDirection('corner');
      tableRectRef.current = table.getBoundingClientRect();

      editor.getEditorState().read(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isTemplateApprovalLineNode(node)) {
          return;
        }
        const startSizes = {
          labelWidth: node.getLabelWidth(),
          approverColWidths: node.getApproverColWidths(),
          headerHeight: node.getHeaderHeight(),
          signHeight: node.getSignHeight(),
        };
        dragStartRef.current = {
          nodeKey,
          kind: 'corner',
          startX: event.clientX,
          startY: event.clientY,
          startSizes,
          startTotalWidth: GetApprovalLineTotalWidth(startSizes),
          startTotalHeight: GetApprovalLineTotalHeight(startSizes),
          minTotalWidth: GetApprovalLineMinTotalWidth(node.getMaxApprovers()),
          minTotalHeight: GetApprovalLineMinTotalHeight(),
          maxApprovers: node.getMaxApprovers(),
        };
      });

      const zoom = calculateZoomLevel(table);

      const onDragMove = (moveEvent) => {
        moveEvent.preventDefault();
        const dragStart = dragStartRef.current;
        if (!dragStart || dragStart.kind !== 'corner') {
          return;
        }

        const deltaX = (moveEvent.clientX - dragStart.startX) / zoom;
        const deltaY = (moveEvent.clientY - dragStart.startY) / zoom;
        const nextTotalWidth = Math.max(
          dragStart.minTotalWidth,
          dragStart.startTotalWidth + deltaX,
        );
        const nextTotalHeight = Math.max(
          dragStart.minTotalHeight,
          dragStart.startTotalHeight + deltaY,
        );
        const scaleX = nextTotalWidth / dragStart.startTotalWidth;
        const scaleY = nextTotalHeight / dragStart.startTotalHeight;
        const nextSizes = ScaleApprovalLineSizes(
          dragStart.startSizes,
          scaleX,
          scaleY,
          dragStart.maxApprovers,
        );
        applyWholeResize(dragStart.nodeKey, nextSizes);
      };

      const endDrag = () => {
        document.removeEventListener('pointermove', onDragMove, true);
        document.removeEventListener('pointerup', endDrag, true);
        document.removeEventListener('pointercancel', endDrag, true);
        resetState();
      };

      document.addEventListener('pointermove', onDragMove, true);
      document.addEventListener('pointerup', endDrag, true);
      document.addEventListener('pointercancel', endDrag, true);
    },
    [applyWholeResize, editor, resetState],
  );

  const beginCellResize = useCallback(
    (direction, event, cellMeta) => {
      if (!cellMeta?.elem || !cellMeta?.table) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const nodeKey = resolveApprovalLineNodeKey(editor, cellMeta.table);
      if (!nodeKey) {
        return;
      }

      const target = { kind: 'cell', meta: cellMeta };
      activeTargetRef.current = target;
      setActiveTarget(target);
      setHoveredDirection(direction);
      setDraggingDirection(direction);
      tableRectRef.current = cellMeta.table.getBoundingClientRect();

      editor.getEditorState().read(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isTemplateApprovalLineNode(node)) {
          return;
        }
        if (direction === 'bottom') {
          const rowKind = resolveApprovalLineRowHeightKind(cellMeta);
          if (!rowKind) {
            return;
          }
          const startHeight =
            rowKind === 'header'
              ? node.getHeaderHeight()
              : rowKind === 'sign'
                ? node.getSignHeight()
                : rowKind === 'extra'
                  ? node.getExtraRowHeight()
                  : node.getSignHeight();
          dragStartRef.current = {
            nodeKey,
            kind: rowKind,
            startY: event.clientY,
            startHeight,
          };
        } else {
          const colKind = resolveApprovalLineColResizeKind(cellMeta);
          if (!colKind) {
            return;
          }
          dragStartRef.current = {
            nodeKey,
            kind: colKind,
            startX: event.clientX,
            startWidth:
              colKind === 'label'
                ? node.getLabelWidth()
                : node.getApproverColWidths()[cellMeta.approverColIndex] ||
                  MIN_APPROVAL_LINE_APPROVER_COL_WIDTH,
            approverColIndex:
              colKind === 'approver' ? cellMeta.approverColIndex : null,
          };
        }
      });

      const zoom = calculateZoomLevel(cellMeta.elem);

      const onDragMove = (moveEvent) => {
        moveEvent.preventDefault();
        const dragStart = dragStartRef.current;
        if (!dragStart || dragStart.kind === 'corner') {
          return;
        }

        if (direction === 'bottom') {
          const delta = (moveEvent.clientY - dragStart.startY) / zoom;
          const nextHeight = Math.round(dragStart.startHeight + delta);
          if (dragStart.kind === 'header') {
            applyCellResize(dragStart.nodeKey, {
              headerHeight: Math.max(MIN_APPROVAL_LINE_HEADER_HEIGHT, nextHeight),
            });
          } else if (dragStart.kind === 'sign') {
            applyCellResize(dragStart.nodeKey, {
              signHeight: Math.max(MIN_APPROVAL_LINE_SIGN_HEIGHT, nextHeight),
            });
          } else if (dragStart.kind === 'extra') {
            applyCellResize(dragStart.nodeKey, {
              extraRowHeight: Math.max(MIN_APPROVAL_LINE_EXTRA_ROW_HEIGHT, nextHeight),
            });
          }
          const minHeight =
            dragStart.kind === 'header'
              ? MIN_APPROVAL_LINE_HEADER_HEIGHT
              : dragStart.kind === 'extra'
                ? MIN_APPROVAL_LINE_EXTRA_ROW_HEIGHT
                : MIN_APPROVAL_LINE_SIGN_HEIGHT;
          dragStartRef.current = {
            ...dragStart,
            startY: moveEvent.clientY,
            startHeight: Math.max(minHeight, nextHeight),
          };
          return;
        }

        const delta = (moveEvent.clientX - dragStart.startX) / zoom;
        const nextWidth = Math.round(dragStart.startWidth + delta);
        if (dragStart.kind === 'label') {
          applyCellResize(dragStart.nodeKey, {
            labelWidth: Math.max(MIN_APPROVAL_LINE_LABEL_WIDTH, nextWidth),
          });
          dragStartRef.current = {
            ...dragStart,
            startX: moveEvent.clientX,
            startWidth: Math.max(MIN_APPROVAL_LINE_LABEL_WIDTH, nextWidth),
          };
        } else if (dragStart.approverColIndex != null) {
          applyCellResize(dragStart.nodeKey, {
            approverColIndex: dragStart.approverColIndex,
            approverColWidth: Math.max(
              MIN_APPROVAL_LINE_APPROVER_COL_WIDTH,
              nextWidth,
            ),
          });
          dragStartRef.current = {
            ...dragStart,
            startX: moveEvent.clientX,
            startWidth: Math.max(MIN_APPROVAL_LINE_APPROVER_COL_WIDTH, nextWidth),
          };
        }
      };

      const endDrag = () => {
        document.removeEventListener('pointermove', onDragMove, true);
        document.removeEventListener('pointerup', endDrag, true);
        document.removeEventListener('pointercancel', endDrag, true);
        resetState();
      };

      document.addEventListener('pointermove', onDragMove, true);
      document.addEventListener('pointerup', endDrag, true);
      document.addEventListener('pointercancel', endDrag, true);
    },
    [applyCellResize, editor, resetState],
  );

  const toggleCellResize = useCallback(
    (direction) =>
      (event) => {
        const target = activeTargetRef.current;
        if (target?.kind !== 'cell') {
          return;
        }
        beginCellResize(direction, event, target.meta);
      },
    [beginCellResize],
  );

  const resolveHoverTarget = useCallback((target, clientX, clientY) => {
    const table = target.closest('.pol-template-approval-line-table');
    if (!(table instanceof HTMLTableElement)) {
      return null;
    }

    const cell = target.closest('.pol-template-approval-line-table td');
    const mode = getApprovalLineResizeModeAtPoint(
      table,
      cell instanceof HTMLTableCellElement ? cell : null,
      clientX,
      clientY,
    );
    if (!mode) {
      return null;
    }

    if (mode === 'corner') {
      return { kind: 'corner', table, mode };
    }

    const meta = GetApprovalLineCellMeta(cell);
    if (!meta) {
      return null;
    }
    return { kind: 'cell', meta, mode, table };
  }, []);

  useEffect(() => {
    const onPointerMove = (event) => {
      if (draggingDirection) {
        return;
      }

      const target = event.target;
      if (!isHTMLElement(target)) {
        return;
      }

      if (
        resizerRef.current?.contains(target) ||
        target.closest('.pol-template-approval-line-resize-corner')
      ) {
        return;
      }

      const hoverTarget = resolveHoverTarget(target, event.clientX, event.clientY);
      if (hoverTarget) {
        activeTargetRef.current = hoverTarget;
        setActiveTarget(hoverTarget);
        tableRectRef.current = hoverTarget.table.getBoundingClientRect();
        setHoveredDirection(hoverTarget.mode);
        return;
      }

      const current = activeTargetRef.current;
      if (current?.table instanceof HTMLTableElement) {
        const rect = current.table.getBoundingClientRect();
        const nearTable =
          event.clientX >= rect.left - RESIZE_EDGE_ZONE &&
          event.clientX <= rect.right + RESIZE_EDGE_ZONE &&
          event.clientY >= rect.top - RESIZE_EDGE_ZONE &&
          event.clientY <= rect.bottom + RESIZE_EDGE_ZONE;
        if (nearTable) {
          const mode = getApprovalLineResizeModeAtPoint(
            current.table,
            null,
            event.clientX,
            event.clientY,
          );
          if (mode) {
            setHoveredDirection(mode);
            return;
          }
        }
      }

      resetState();
    };

    const resizerContainer = resizerRef.current;
    resizerContainer?.addEventListener('pointermove', onPointerMove, {
      capture: true,
    });

    const removeRootListener = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }
      rootElement.addEventListener('pointermove', onPointerMove);
      return () => {
        rootElement.removeEventListener('pointermove', onPointerMove);
      };
    });

    return () => {
      removeRootListener();
      resizerContainer?.removeEventListener('pointermove', onPointerMove, {
        capture: true,
      });
    };
  }, [draggingDirection, editor, resetState, resolveHoverTarget]);

  useEffect(() => {
    const onApprovalLinePointerDown = (event) => {
      if (event.button !== 0) {
        return;
      }
      const target = event.target;
      if (!isHTMLElement(target)) {
        return;
      }
      if (
        target.closest('.TableCellResizer__resizer') ||
        target.closest('.pol-template-approval-line-resize-corner')
      ) {
        return;
      }

      const table = target.closest('.pol-template-approval-line-table');
      if (!(table instanceof HTMLTableElement)) {
        return;
      }

      if (getApprovalLineTableCornerAtPoint(table, event.clientX, event.clientY)) {
        beginCornerResize(event, table);
        return;
      }

      const cell = target.closest('.pol-template-approval-line-table td');
      if (!(cell instanceof HTMLTableCellElement)) {
        return;
      }

      const meta = GetApprovalLineCellMeta(cell);
      if (!meta) {
        return;
      }

      const mode = getApprovalLineResizeModeAtPoint(
        table,
        cell,
        event.clientX,
        event.clientY,
      );
      if (mode === 'corner') {
        beginCornerResize(event, table);
      } else if (mode) {
        beginCellResize(mode, event, meta);
      }
    };

    const removeRootListener = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }
      rootElement.addEventListener('pointerdown', onApprovalLinePointerDown, true);
      return () => {
        rootElement.removeEventListener(
          'pointerdown',
          onApprovalLinePointerDown,
          true,
        );
      };
    });

    return removeRootListener;
  }, [beginCellResize, beginCornerResize, editor]);

  const useCanvasPortal = isPageCanvasPortal(portalEl);
  const activeTable =
    activeTarget?.table instanceof HTMLTableElement ? activeTarget.table : null;
  const activeCell =
    activeTarget?.kind === 'cell' ? activeTarget.meta : null;

  const resizerStyles = (() => {
    if (!activeCell?.elem) {
      return { bottom: null, right: null };
    }

    const cellRect = activeCell.elem.getBoundingClientRect();
    const local = useCanvasPortal
      ? documentRectToPortalLocal(cellRect, portalEl)
      : {
          top: cellRect.top + window.scrollY,
          left: cellRect.left + window.scrollX,
          width: cellRect.width,
          height: cellRect.height,
        };
    const { height, width, top, left } = local;
    const zoneWidth = 16;

    const styles = {
      bottom: buildResizerStyle(
        portalEl,
        top + height - zoneWidth / 2,
        left,
        width,
        zoneWidth,
        { backgroundColor: 'transparent', cursor: 'row-resize' },
      ),
      right: buildResizerStyle(
        portalEl,
        top,
        left + width - zoneWidth / 2,
        zoneWidth,
        height,
        { backgroundColor: 'transparent', cursor: 'col-resize' },
      ),
    };

    const tableRect = tableRectRef.current;
    const tableLocal = tableRect
      ? useCanvasPortal
        ? documentRectToPortalLocal(tableRect, portalEl)
        : {
            top: tableRect.top + window.scrollY,
            left: tableRect.left + window.scrollX,
            width: tableRect.width,
            height: tableRect.height,
          }
      : null;

    if (!draggingDirection && hoveredDirection === 'right' && styles.right) {
      const halfZoneWidth = zoneWidth / 2;
      const highlightWidth = 2;
      const highlightStart = halfZoneWidth - highlightWidth / 2;
      styles.right.backgroundImage = `linear-gradient(90deg, transparent ${highlightStart}px, ${ACTIVE_RESIZER_COLOR} ${highlightStart}px, ${ACTIVE_RESIZER_COLOR} ${
        highlightStart + highlightWidth
      }px, transparent ${highlightStart + highlightWidth}px)`;
      styles.right.mixBlendMode = 'unset';
      if (tableLocal) {
        styles.right.top = `${tableLocal.top}px`;
        styles.right.height = `${tableLocal.height}px`;
      }
    } else if (!draggingDirection && hoveredDirection === 'bottom' && styles.bottom) {
      const halfZoneWidth = zoneWidth / 2;
      const highlightHeight = 2;
      const highlightStart = halfZoneWidth - highlightHeight / 2;
      styles.bottom.backgroundImage = `linear-gradient(180deg, transparent ${highlightStart}px, ${ACTIVE_RESIZER_COLOR} ${highlightStart}px, ${ACTIVE_RESIZER_COLOR} ${
        highlightStart + highlightHeight
      }px, transparent ${highlightStart + highlightHeight}px)`;
      styles.bottom.mixBlendMode = 'unset';
      if (tableLocal) {
        styles.bottom.left = `${tableLocal.left}px`;
        styles.bottom.width = `${tableLocal.width}px`;
      }
    }

    return styles;
  })();

  const cornerStyle = (() => {
    if (!activeTable) {
      return null;
    }
    const tableRect = activeTable.getBoundingClientRect();
    const local = useCanvasPortal
      ? documentRectToPortalLocal(tableRect, portalEl)
      : {
          top: tableRect.top + window.scrollY,
          left: tableRect.left + window.scrollX,
          width: tableRect.width,
          height: tableRect.height,
        };
    return buildResizerStyle(
      portalEl,
      local.top + local.height - CORNER_HANDLE_SIZE / 2,
      local.left + local.width - CORNER_HANDLE_SIZE / 2,
      CORNER_HANDLE_SIZE,
      CORNER_HANDLE_SIZE,
      { backgroundColor: 'transparent' },
    );
  })();

  const showCol =
    activeCell &&
    (activeCell.isLabel ||
      activeCell.isRowLabel ||
      activeCell.isHeader ||
      activeCell.isSign ||
      activeCell.isExtra);
  const showRow =
    activeCell &&
    (activeCell.isHeader ||
      activeCell.isSign ||
      activeCell.isExtra ||
      (activeCell.isRowLabel && activeCell.isExtraRow) ||
      (activeCell.isRowLabel &&
        !activeCell.isExtraRow &&
        activeCell.table.getAttribute('data-template-layout-variant') === 'matrix'));
  const showCellResizers =
    activeCell != null &&
    hoveredDirection !== 'corner' &&
    draggingDirection !== 'corner' &&
    (hoveredDirection === 'right' ||
      hoveredDirection === 'bottom' ||
      draggingDirection === 'right' ||
      draggingDirection === 'bottom');
  const showCornerHandle =
    activeTable != null &&
    (hoveredDirection === 'corner' || draggingDirection === 'corner');

  return (
    <div ref={resizerRef}>
      {showCellResizers &&
        createPortal(
          <>
            {showRow && resizerStyles.bottom ? (
              <div
                className={`TableCellResizer__resizer TableCellResizer__ui TableCellResizer__ui--row${
                  hoveredDirection === 'bottom' || draggingDirection === 'bottom'
                    ? ' is-hot'
                    : ''
                }`}
                style={resizerStyles.bottom}
                onPointerDown={toggleCellResize('bottom')}
              />
            ) : null}
            {showCol && resizerStyles.right ? (
              <div
                className={`TableCellResizer__resizer TableCellResizer__ui TableCellResizer__ui--col${
                  hoveredDirection === 'right' || draggingDirection === 'right'
                    ? ' is-hot'
                    : ''
                }`}
                style={resizerStyles.right}
                onPointerDown={toggleCellResize('right')}
              />
            ) : null}
          </>,
          portalEl,
        )}
      {showCornerHandle && cornerStyle
        ? createPortal(
            <div
              className={`pol-template-approval-line-resize-corner${
                hoveredDirection === 'corner' || draggingDirection === 'corner'
                  ? ' is-hot'
                  : ''
              }`}
              style={cornerStyle}
              title="결재선 전체 크기 조절"
              onPointerDown={(event) => {
                if (activeTable) {
                  beginCornerResize(event, activeTable);
                }
              }}
            />,
            portalEl,
          )
        : null}
    </div>
  );
}

export default function TemplateApprovalLineResizePlugin() {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const isDraft = usePolDraftMode();
  const [portalEl, setPortalEl] = useState(null);

  useEffect(() => {
    setPortalEl(getEditorPortalContainer(editor));
  }, [editor]);

  if (!isEditable || isDraft || !portalEl) {
    return null;
  }

  return <ApprovalLineResizer editor={editor} portalEl={portalEl} />;
}
