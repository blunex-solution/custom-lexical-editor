/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 */

import './TableCellResizerPlugin.css';

import {scheduleFitAllTableImages} from '../utils/TableImageFit';

import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {useLexicalEditable} from '@lexical/react/useLexicalEditable';
import {
  $getTableNodeFromLexicalNodeOrThrow,
  $isTableCellNode,
  getDOMCellFromTarget,
  getTableElement,
  TableNode,
} from '@lexical/table';
import {calculateZoomLevel, mergeRegister} from '@lexical/utils';
import {
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  isHTMLElement,
  SKIP_SCROLL_INTO_VIEW_TAG,
} from 'lexical';
import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

import {
  $adjustTableColumnWidth,
  $getResizeColumnIndex,
  $getRowHeightForCell,
  $setTableRowHeightForCell,
  DEFAULT_COLUMN_WIDTH,
  MIN_ROW_HEIGHT,
} from '../utils/TableCellWidth';
import { isHydratingFromSaved } from '../utils/EditorBootstrap';
import { pauseEditorHeavyWork } from '../utils/EditorInteractionGuard';
import {
  clipResizerZone,
  documentRectToPortalLocal,
  getEditorPortalContainer,
  isPageCanvasPortal,
} from '../utils/EditorPortalUtils';

const ACTIVE_RESIZER_COLOR = '#76b6ff';
const RESIZE_EDGE_ZONE = 12;

function getResizeEdgeAtPoint(cellElem, clientX, clientY) {
  const rect = cellElem.getBoundingClientRect();
  const nearBottom =
    clientY >= rect.bottom - RESIZE_EDGE_ZONE &&
    clientY <= rect.bottom + 4;
  const nearRight =
    clientX >= rect.right - RESIZE_EDGE_ZONE &&
    clientX <= rect.right + 4;
  if (nearBottom) {
    return 'bottom';
  }
  if (nearRight) {
    return 'right';
  }
  return null;
}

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

function TableCellResizer({ editor, portalEl }) {
  const targetRef = useRef(null);
  const resizerRef = useRef(null);
  const tableRectRef = useRef(null);
  const [hasTable, setHasTable] = useState(false);

  const pointerStartPosRef = useRef(null);
  const [pointerCurrentPos, updatePointerCurrentPos] =
    useState(null);

  const [activeCell, updateActiveCell] = useState(null);
  const [draggingDirection, updateDraggingDirection] =
    useState(null);
  const [hoveredDirection, updateHoveredDirection] =
    useState(null);
  const [tableSelectGesture, setTableSelectGesture] = useState(false);
  const activeCellRef = useRef(null);
  const rowDragStartRef = useRef(null);

  const resetState = useCallback(() => {
    activeCellRef.current = null;
    updateActiveCell(null);
    targetRef.current = null;
    updateDraggingDirection(null);
    updateHoveredDirection(null);
    pointerStartPosRef.current = null;
    tableRectRef.current = null;
  }, []);

  useEffect(() => {
    const tableKeys = new Set();
    return mergeRegister(
      editor.registerMutationListener(TableNode, (nodeMutations) => {
        const createdKeys = [];
        for (const [nodeKey, mutation] of nodeMutations) {
          if (mutation === 'destroyed') {
            tableKeys.delete(nodeKey);
          } else {
            tableKeys.add(nodeKey);
            if (mutation === 'created') {
              createdKeys.push(nodeKey);
            }
          }
        }
        setHasTable(tableKeys.size > 0);

        if (!createdKeys.length) return;

        if (isHydratingFromSaved()) {
          return;
        }

        editor.update(() => {
          for (const nodeKey of createdKeys) {
            const tableNode = $getNodeByKey(nodeKey);
            if (!tableNode) continue;
            const columnCount = tableNode.getColumnCount();
            const colWidths = tableNode.getColWidths();
            if (colWidths && colWidths.length === columnCount) {
              continue;
            }
            tableNode.setColWidths(
              Array(columnCount).fill(DEFAULT_COLUMN_WIDTH),
            );
          }
        });
      }),
    );
  }, [editor]);

  useEffect(() => {
    activeCellRef.current = activeCell;
  }, [activeCell]);

  useEffect(() => {
    if (!hasTable) {
      return;
    }

    const updateHoveredEdge = (cellElem, clientX, clientY) => {
      const edge = getResizeEdgeAtPoint(cellElem, clientX, clientY);
      updateHoveredDirection(edge);
    };

    const onPointerMove = (event) => {
      const target = event.target;
      if (!isHTMLElement(target)) {
        return;
      }

      if (tableSelectGesture) {
        return;
      }

      if (draggingDirection) {
        return;
      }
      if (resizerRef.current && resizerRef.current.contains(target)) {
        return;
      }

      const cell = getDOMCellFromTarget(target);

      if (cell && activeCell !== cell) {
        targetRef.current = target;
        editor.getEditorState().read(
          () => {
            const tableCellNode = $getNearestNodeFromDOMNode(cell.elem);
            if (!tableCellNode) {
              throw new Error('TableCellResizer: Table cell node not found.');
            }

            const tableNode =
              $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
            const tableElement = getTableElement(
              tableNode,
              editor.getElementByKey(tableNode.getKey()),
            );

            if (!tableElement) {
              throw new Error('TableCellResizer: Table element not found.');
            }

            tableRectRef.current = tableElement.getBoundingClientRect();
            activeCellRef.current = cell;
            updateActiveCell(cell);
          },
          {editor},
        );
        updateHoveredEdge(cell.elem, event.clientX, event.clientY);
      } else if (cell == null) {
        if (activeCell?.elem) {
          const rect = activeCell.elem.getBoundingClientRect();
          const nearCell =
            event.clientX >= rect.left - RESIZE_EDGE_ZONE &&
            event.clientX <= rect.right + RESIZE_EDGE_ZONE &&
            event.clientY >= rect.top - RESIZE_EDGE_ZONE &&
            event.clientY <= rect.bottom + RESIZE_EDGE_ZONE;
          if (nearCell) {
            updateHoveredEdge(activeCell.elem, event.clientX, event.clientY);
            return;
          }
        }
        resetState();
      } else if (activeCell?.elem) {
        targetRef.current = target;
        updateHoveredEdge(activeCell.elem, event.clientX, event.clientY);
      }
    };

    const onPointerDown = (event) => {
      const isTouchEvent = event.pointerType === 'touch';
      if (isTouchEvent) {
        onPointerMove(event);
      }
    };

    const resizerContainer = resizerRef.current;
    resizerContainer?.addEventListener('pointermove', onPointerMove, {
      capture: true,
    });

    const removeRootListener = editor.registerRootListener(rootElement => {
      if (rootElement) {
        rootElement.addEventListener('pointermove', onPointerMove);
        rootElement.addEventListener('pointerdown', onPointerDown);
        return () => {
          rootElement.removeEventListener('pointermove', onPointerMove);
          rootElement.removeEventListener('pointerdown', onPointerDown);
        };
      }
    });

    return () => {
      removeRootListener();
      resizerContainer?.removeEventListener('pointermove', onPointerMove);
    };
  }, [
    activeCell,
    draggingDirection,
    editor,
    resetState,
    hasTable,
    tableSelectGesture,
  ]);

  const isHeightChanging = (direction) => {
    if (direction === 'bottom') {
      return true;
    }
    return false;
  };

  const applyRowHeight = useCallback(
    (heightPx) => {
      const cell = activeCellRef.current;
      if (!cell) {
        return;
      }

      editor.update(
        () => {
          const tableCellNode = $getNearestNodeFromDOMNode(cell.elem);
          if (!$isTableCellNode(tableCellNode)) {
            return;
          }
          $setTableRowHeightForCell(tableCellNode, heightPx, editor);
        },
        {tag: SKIP_SCROLL_INTO_VIEW_TAG},
      );
    },
    [editor],
  );

  const updateColumnWidth = useCallback(
    (widthChange) => {
      const cell = activeCellRef.current;
      if (!cell) {
        return;
      }
      editor.update(
        () => {
          const tableCellNode = $getNearestNodeFromDOMNode(cell.elem);
          if (!$isTableCellNode(tableCellNode)) {
            return;
          }

          const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
          const columnIndex = $getResizeColumnIndex(tableCellNode, tableNode);
          if (columnIndex === undefined) {
            return;
          }

          $adjustTableColumnWidth(tableNode, columnIndex, widthChange, editor);
        },
        {tag: SKIP_SCROLL_INTO_VIEW_TAG},
      );
    },
    [editor],
  );

  const beginResize = useCallback(
    (direction, event, cell) => {
      if (!cell?.elem) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      activeCellRef.current = cell;
      updateActiveCell(cell);
      updateHoveredDirection(direction);

      editor.getEditorState().read(
        () => {
          const tableCellNode = $getNearestNodeFromDOMNode(cell.elem);
          if (!tableCellNode) {
            return;
          }
          const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
          const tableElement = getTableElement(
            tableNode,
            editor.getElementByKey(tableNode.getKey()),
          );
          if (tableElement) {
            tableRectRef.current = tableElement.getBoundingClientRect();
          }
          if (direction === 'bottom' && $isTableCellNode(tableCellNode)) {
            rowDragStartRef.current = {
              startY: event.clientY,
              startRowHeight: $getRowHeightForCell(tableCellNode, editor),
            };
          } else {
            rowDragStartRef.current = null;
          }
        },
        {editor},
      );

      const zoom = calculateZoomLevel(cell.elem);
      pointerStartPosRef.current = {
        x: event.clientX,
        y: event.clientY,
      };
      updatePointerCurrentPos(pointerStartPosRef.current);
      updateDraggingDirection(direction);
      const resumeHeavyWork = pauseEditorHeavyWork(editor);

      let dragRaf = 0;
      let pendingHeight = null;
      let fitRaf = 0;

      const scheduleLiveImageFit = () => {
        if (fitRaf) return;
        fitRaf = requestAnimationFrame(() => {
          fitRaf = 0;
          scheduleFitAllTableImages(editor, { force: true, overrideUserSized: true });
        });
      };

      const onDragMove = (moveEvent) => {
        moveEvent.preventDefault();
        updatePointerCurrentPos({
          x: moveEvent.clientX,
          y: moveEvent.clientY,
        });

        if (direction === 'bottom') {
          const dragStart = rowDragStartRef.current;
          if (!dragStart) {
            return;
          }
          const heightChange =
            (moveEvent.clientY - dragStart.startY) / zoom;
          pendingHeight = Math.max(
            MIN_ROW_HEIGHT,
            Math.round(dragStart.startRowHeight + heightChange),
          );
          if (dragRaf) return;
          dragRaf = requestAnimationFrame(() => {
            dragRaf = 0;
            if (pendingHeight != null) {
              applyRowHeight(pendingHeight);
              scheduleLiveImageFit();
            }
          });
          return;
        }

        const widthChange =
          (moveEvent.clientX - pointerStartPosRef.current.x) / zoom;
        if (widthChange !== 0) {
          updateColumnWidth(widthChange);
          pointerStartPosRef.current.x = moveEvent.clientX;
          scheduleLiveImageFit();
        }
      };

      const endDrag = (upEvent) => {
        upEvent.preventDefault();
        resumeHeavyWork();
        if (dragRaf) {
          cancelAnimationFrame(dragRaf);
        }
        if (fitRaf) {
          cancelAnimationFrame(fitRaf);
          fitRaf = 0;
        }
        document.removeEventListener('pointermove', onDragMove, true);
        document.removeEventListener('pointerup', endDrag, true);
        document.removeEventListener('pointercancel', endDrag, true);
        rowDragStartRef.current = null;
        // 열·행 리사이즈 모두: 셀 크기에 맞춰 이미지 contain 재적용
        scheduleFitAllTableImages(editor, { force: true, overrideUserSized: true });
        resetState();
      };

      document.addEventListener('pointermove', onDragMove, true);
      document.addEventListener('pointerup', endDrag, true);
      document.addEventListener('pointercancel', endDrag, true);
    },
    [editor, resetState, updateColumnWidth, applyRowHeight],
  );

  const toggleResize = useCallback(
    (direction) =>
      (event) => {
        const cell = activeCellRef.current;
        if (!cell) {
          return;
        }
        beginResize(direction, event, cell);
      },
    [beginResize],
  );

  useEffect(() => {
    const onTablePointerDown = (event) => {
      if (event.button !== 0) {
        return;
      }
      const target = event.target;
      if (!isHTMLElement(target)) {
        return;
      }
      if (target.closest('.TableCellResizer__resizer')) {
        return;
      }
      // 이미지 리사이즈 핸들·이미지 자체는 표 셀 리사이즈가 가로채지 않음
      if (
        target.closest(
          '.pol-lex-image-resizer, .pol-lex-inline-image-wrap, .pol-lex-inline-image',
        )
      ) {
        return;
      }

      const domCell = getDOMCellFromTarget(target);
      if (!domCell) {
        return;
      }

      const edge = getResizeEdgeAtPoint(
        domCell.elem,
        event.clientX,
        event.clientY,
      );
      if (edge) {
        beginResize(edge, event, domCell);
        return;
      }

      setTableSelectGesture(true);
      updateHoveredDirection(null);
    };

    const endTableSelectGesture = () => {
      setTableSelectGesture(false);
    };

    const removeRootListener = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }
      rootElement.addEventListener('pointerdown', onTablePointerDown, true);
      rootElement.addEventListener('pointerup', endTableSelectGesture, true);
      rootElement.addEventListener('pointercancel', endTableSelectGesture, true);
      return () => {
        rootElement.removeEventListener('pointerdown', onTablePointerDown, true);
        rootElement.removeEventListener('pointerup', endTableSelectGesture, true);
        rootElement.removeEventListener(
          'pointercancel',
          endTableSelectGesture,
          true,
        );
      };
    });

    return removeRootListener;
  }, [beginResize, editor]);

  const useCanvasPortal = isPageCanvasPortal(portalEl);

  const getResizers = useCallback(() => {
    if (activeCell) {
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
      const zoom = calculateZoomLevel(activeCell.elem);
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

      if (draggingDirection && pointerCurrentPos && tableLocal) {
        if (isHeightChanging(draggingDirection)) {
          const dragTop = useCanvasPortal
            ? pointerCurrentPos.y -
              portalEl.getBoundingClientRect().top +
              portalEl.scrollTop
            : window.scrollY + pointerCurrentPos.y / zoom;
          styles[draggingDirection] = buildResizerStyle(
            portalEl,
            dragTop,
            tableLocal.left,
            tableLocal.width,
            3,
            { backgroundColor: '#adf' },
          );
        } else {
          const dragLeft = useCanvasPortal
            ? pointerCurrentPos.x -
              portalEl.getBoundingClientRect().left +
              portalEl.scrollLeft
            : window.scrollX + pointerCurrentPos.x / zoom;
          styles[draggingDirection] = buildResizerStyle(
            portalEl,
            tableLocal.top,
            dragLeft,
            3,
            tableLocal.height,
            { backgroundColor: '#adf' },
          );
        }

        if (!styles[draggingDirection]) {
          return { bottom: null, right: null, left: null, top: null };
        }

        styles[draggingDirection].backgroundColor = '#adf';
        styles[draggingDirection].mixBlendMode = 'unset';
      } else if (!draggingDirection && hoveredDirection === 'right' && styles.right) {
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
    }

    return {
      bottom: null,
      left: null,
      right: null,
      top: null,
    };
  }, [
    activeCell,
    draggingDirection,
    hoveredDirection,
    pointerCurrentPos,
    portalEl,
    useCanvasPortal,
  ]);

  const handlePointerEnter = useCallback(
    (direction) =>
      () => {
        if (!draggingDirection) {
          updateHoveredDirection(direction);
        }
      },
    [draggingDirection],
  );

  const handlePointerLeave = useCallback(() => {
    if (!draggingDirection) {
      updateHoveredDirection(null);
    }
  }, [draggingDirection]);

  const resizerStyles = getResizers();

  const showResizerHandles =
    activeCell != null &&
    (!tableSelectGesture || draggingDirection != null) &&
    (hoveredDirection != null || draggingDirection != null);

  return (
    <div ref={resizerRef}>
      {showResizerHandles && (
        <>
          <div
            className={`TableCellResizer__resizer TableCellResizer__ui TableCellResizer__ui--col${
              hoveredDirection === 'right' || draggingDirection === 'right'
                ? ' is-hot'
                : ''
            }`}
            style={resizerStyles.right || undefined}
            onPointerEnter={handlePointerEnter('right')}
            onPointerLeave={handlePointerLeave}
            onPointerDown={toggleResize('right')}
          />
          <div
            className={`TableCellResizer__resizer TableCellResizer__ui TableCellResizer__ui--row${
              hoveredDirection === 'bottom' || draggingDirection === 'bottom'
                ? ' is-hot'
                : ''
            }`}
            style={resizerStyles.bottom || undefined}
            onPointerEnter={handlePointerEnter('bottom')}
            onPointerLeave={handlePointerLeave}
            onPointerDown={toggleResize('bottom')}
          />
        </>
      )}
    </div>
  );
}

export default function TableCellResizerPlugin() {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();

  if (!isEditable) {
    return null;
  }

  const portalEl = getEditorPortalContainer(editor);
  return createPortal(
    <TableCellResizer editor={editor} portalEl={portalEl} />,
    portalEl,
  );
}
