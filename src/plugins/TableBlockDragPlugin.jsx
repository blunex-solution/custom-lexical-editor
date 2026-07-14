/**
 * 표 블록 드래그 — 위·아래 순서 변경 + 다른 표 옆(좌·우) 배치
 */
import { mergeRegister } from '@lexical/utils';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getNodeByKey,
  COMMAND_PRIORITY_CRITICAL,
  COMMAND_PRIORITY_HIGH,
  DRAGOVER_COMMAND,
  DROP_COMMAND,
} from 'lexical';
import { useCallback, useEffect, useRef } from 'react';

import { $isTableCellNode, $isTableNode } from '@lexical/table';

import {
  $dropTableBlockBeside,
  $getTopLevelBlockAncestor,
  $getTopLevelBlockFromDom,
  $isTableDragBlock,
  $resolveBlockDropAtPoint,
} from '../utils/DragBlockUtils';
import { registerActiveTableBlockDragKeyGetter } from '../utils/EditorInteractionGuard';
import { STRUCTURAL_MOVE_UPDATE_TAG } from '../utils/TemplateFieldUpdate';
import {
  $commitNestedTableInCellDrop,
  $commitNestedTableToBlockDrop,
  $isNestedTableNode,
  $resolveNestedTableDropAtPoint,
  getNestedTableDropIndicatorRect,
  getNestedTableDropRefChildDom,
} from '../utils/NestedTableMove';
import { documentRectToPortalLocal } from '../utils/EditorPortalUtils';

const LEXICAL_DRAG_BLOCK = 'application/x-lexical-drag-block';
const SIDE_THRESHOLD = 0.32;
const STRUCTURAL_UPDATE = { tag: STRUCTURAL_MOVE_UPDATE_TAG };

/** @type {string | null} */
let activeDragBlockKey = null;

/** @type {{ handleAt: (clientX: number, clientY: number) => boolean, commitDrop: () => boolean, hideIndicator: () => void } | null} */
let dragSessionApi = null;

let dragMoveRaf = 0;
/** @type {{ clientX: number, clientY: number } | null} */
let pendingDragPoint = null;

/** @type {HTMLElement | null} */
let indicatorEl = null;

function indicatorEquals(prev, next) {
  if (!prev && !next) return true;
  if (!prev || !next) return false;
  return (
    prev.mode === next.mode &&
    prev.top === next.top &&
    prev.left === next.left &&
    prev.width === next.width &&
    prev.height === next.height &&
    prev.side === next.side
  );
}

function paintIndicator(anchorElem, next) {
  if (!anchorElem) return;
  if (!indicatorEl || indicatorEl.parentElement !== anchorElem) {
    indicatorEl?.remove();
    indicatorEl = document.createElement('div');
    indicatorEl.className = 'pol-lex-table-drop-indicator';
    indicatorEl.setAttribute('aria-hidden', 'true');
    indicatorEl.style.position = 'absolute';
    indicatorEl.style.zIndex = '40';
    indicatorEl.style.pointerEvents = 'none';
    indicatorEl.style.display = 'none';
    anchorElem.appendChild(indicatorEl);
  }

  if (!next) {
    indicatorEl.style.display = 'none';
    return;
  }

  indicatorEl.style.display = 'block';
  if (next.mode === 'vertical') {
    indicatorEl.className =
      'pol-lex-table-drop-indicator pol-lex-table-drop-indicator--row';
    indicatorEl.style.top = `${next.top}px`;
    indicatorEl.style.left = `${next.left}px`;
    indicatorEl.style.width = `${next.width}px`;
    indicatorEl.style.height = `${next.height}px`;
    indicatorEl.style.right = '';
  } else {
    indicatorEl.className = `pol-lex-table-drop-indicator pol-lex-table-drop-indicator--${next.side}`;
    indicatorEl.style.top = `${next.top}px`;
    indicatorEl.style.left = `${next.left}px`;
    indicatorEl.style.height = `${next.height}px`;
    indicatorEl.style.width = '';
    indicatorEl.style.right = '';
  }
}

export function getActiveDragBlockKey() {
  return activeDragBlockKey;
}

export function setActiveDragBlockKey(key) {
  activeDragBlockKey = key;
}

function isTableMoveControlTarget(target) {
  return (
    target instanceof HTMLElement &&
    !!target.closest(`.${CONTROL_HIT_CLASS}`)
  );
}

function resolveDropSide(clientX, targetDom) {
  const rect = targetDom.getBoundingClientRect();
  if (rect.width <= 0) return null;
  const rel = (clientX - rect.left) / rect.width;
  if (rel < SIDE_THRESHOLD) return 'left';
  if (rel > 1 - SIDE_THRESHOLD) return 'right';
  return null;
}

export function tableBlockDragPointerMove(clientX, clientY) {
  if (!dragSessionApi || !activeDragBlockKey) return;
  pendingDragPoint = { clientX, clientY };
  if (dragMoveRaf) return;
  dragMoveRaf = requestAnimationFrame(() => {
    dragMoveRaf = 0;
    const point = pendingDragPoint;
    pendingDragPoint = null;
    if (!point || !dragSessionApi || !activeDragBlockKey) return;
    dragSessionApi.handleAt(point.clientX, point.clientY);
  });
}

export function tableBlockDragPointerUp() {
  if (dragMoveRaf) {
    cancelAnimationFrame(dragMoveRaf);
    dragMoveRaf = 0;
  }
  if (pendingDragPoint && dragSessionApi && activeDragBlockKey) {
    dragSessionApi.handleAt(pendingDragPoint.clientX, pendingDragPoint.clientY);
    pendingDragPoint = null;
  }
  if (!dragSessionApi) return false;
  const handled = dragSessionApi.commitDrop();
  dragSessionApi.hideIndicator();
  activeDragBlockKey = null;
  return handled;
}

export default function TableBlockDragPlugin({ anchorElem }) {
  const [editor] = useLexicalComposerContext();
  const lastDropSideRef = useRef(null);
  const lastTargetKeyRef = useRef(null);
  const verticalDropRef = useRef(null);
  const nestedDropRef = useRef(null);
  const lastIndicatorRef = useRef(null);

  const hideIndicator = useCallback(() => {
    paintIndicator(anchorElem, null);
    lastIndicatorRef.current = null;
    lastDropSideRef.current = null;
    lastTargetKeyRef.current = null;
    verticalDropRef.current = null;
    nestedDropRef.current = null;
  }, [anchorElem]);

  const showIndicator = useCallback(
    (next) => {
      if (indicatorEquals(lastIndicatorRef.current, next)) {
        return;
      }
      lastIndicatorRef.current = next;
      paintIndicator(anchorElem, next);
    },
    [anchorElem],
  );

  const handleDragAt = useCallback(
    (clientX, clientY) => {
      if (!anchorElem || !activeDragBlockKey) return false;

      const draggedNode = editor.getEditorState().read(
        () => $getNodeByKey(activeDragBlockKey),
        { editor },
      );

      if (!draggedNode) {
        hideIndicator();
        return false;
      }

      const isNestedDrag = editor.getEditorState().read(
        () => $isNestedTableNode(draggedNode),
        { editor },
      );

      if (isNestedDrag) {
        const nestedDrop = $resolveNestedTableDropAtPoint(
          editor,
          clientX,
          clientY,
          activeDragBlockKey,
        );

        if (nestedDrop) {
          const refChildDom = getNestedTableDropRefChildDom(editor, nestedDrop);
          const indicatorRect = getNestedTableDropIndicatorRect(
            editor,
            nestedDrop,
            refChildDom,
            nestedDrop.insertAfter,
          );

          if (indicatorRect) {
            const local = documentRectToPortalLocal(indicatorRect, anchorElem);
            lastDropSideRef.current = null;
            lastTargetKeyRef.current = null;
            verticalDropRef.current = null;
            nestedDropRef.current = nestedDrop;
            showIndicator({
              mode: 'vertical',
              top: local.top,
              left: local.left,
              width: local.width,
              height: local.height,
            });
            return true;
          }
        }
        nestedDropRef.current = null;
      }

      const drop = $resolveBlockDropAtPoint(
        editor,
        clientX,
        clientY,
        activeDragBlockKey,
      );
      if (!drop) {
        hideIndicator();
        return false;
      }

      nestedDropRef.current = null;
      const { targetKey, targetNode, targetDom, insertAfter } = drop;
      const rect = targetDom.getBoundingClientRect();
      const local = documentRectToPortalLocal(rect, anchorElem);

      const isHorizontalTableDrop = editor.getEditorState().read(
        () =>
          !isNestedDrag &&
          $isTableDragBlock(targetNode) &&
          targetNode.getKey() !== activeDragBlockKey,
        { editor },
      );

      if (isHorizontalTableDrop) {
        const side = resolveDropSide(clientX, targetDom);
        if (side) {
          const lineLeft =
            side === 'left' ? local.left - 2 : local.left + local.width - 2;

          lastDropSideRef.current = side;
          lastTargetKeyRef.current = targetKey;
          verticalDropRef.current = null;
          showIndicator({
            mode: 'horizontal',
            top: local.top,
            left: lineLeft,
            height: local.height,
            side,
          });
          return true;
        }
      }

      const lineTop =
        (insertAfter ? local.top + local.height : local.top) - 2;

      lastDropSideRef.current = null;
      lastTargetKeyRef.current = null;
      verticalDropRef.current = {
        targetKey,
        insertAfter,
      };
      showIndicator({
        mode: 'vertical',
        top: lineTop,
        left: local.left,
        width: local.width,
        height: 4,
      });
      return true;
    },
    [anchorElem, editor, hideIndicator, showIndicator],
  );

  const commitDrop = useCallback(() => {
    if (!activeDragBlockKey) return false;

    const side = lastDropSideRef.current;
    const targetKey = lastTargetKeyRef.current;
    const verticalDrop = verticalDropRef.current;
    const nestedDrop = nestedDropRef.current;

    if (nestedDrop?.mode === 'in-cell') {
      let handled = false;
      editor.update(() => {
        handled = $commitNestedTableInCellDrop(
          activeDragBlockKey,
          nestedDrop,
        );
      }, STRUCTURAL_UPDATE);
      return handled;
    }

    if (side && targetKey) {
      let handled = false;
      editor.update(() => {
        const dragged = $getNodeByKey(activeDragBlockKey)?.getLatest();
        const target = $getNodeByKey(targetKey)?.getLatest();
        if (dragged && target) {
          handled = $dropTableBlockBeside(dragged, target, side);
        }
      }, STRUCTURAL_UPDATE);
      if (handled) {
        return true;
      }
    }

    if (verticalDrop?.targetKey) {
      let handled = false;
      editor.update(() => {
        const dragged = $getNodeByKey(activeDragBlockKey)?.getLatest();
        if ($isNestedTableNode(dragged)) {
          handled = $commitNestedTableToBlockDrop(
            activeDragBlockKey,
            verticalDrop.targetKey,
            verticalDrop.insertAfter,
          );
          return;
        }

        const target = $getNodeByKey(verticalDrop.targetKey)?.getLatest();
        if (!dragged || !target || dragged.getKey() === target.getKey()) {
          return;
        }

        let nodeToMove = dragged;
        if ($isTableNode(nodeToMove) && $isTableCellNode(nodeToMove.getParent())) {
          nodeToMove = nodeToMove.getLatest();
        }

        if (verticalDrop.insertAfter) {
          target.insertAfter(nodeToMove);
        } else {
          target.insertBefore(nodeToMove);
        }
        handled = true;
      }, STRUCTURAL_UPDATE);
      return handled;
    }

    return false;
  }, [editor]);

  useEffect(() => {
    registerActiveTableBlockDragKeyGetter(getActiveDragBlockKey);
    return () => {
      registerActiveTableBlockDragKeyGetter(() => null);
    };
  }, []);

  useEffect(() => {
    dragSessionApi = {
      handleAt: handleDragAt,
      commitDrop,
      hideIndicator,
    };

    return () => {
      dragSessionApi = null;
      if (dragMoveRaf) {
        cancelAnimationFrame(dragMoveRaf);
        dragMoveRaf = 0;
      }
      pendingDragPoint = null;
      indicatorEl?.remove();
      indicatorEl = null;
    };
  }, [commitDrop, handleDragAt, hideIndicator]);

  useEffect(() => {
    const onDragStart = (event) => {
      if (isTableMoveControlTarget(event.target)) {
        return;
      }

      const dt = event.dataTransfer;
      if (!dt) return;

      if (activeDragBlockKey) {
        try {
          dt.setData(LEXICAL_DRAG_BLOCK, activeDragBlockKey);
        } catch {
          /* ignore */
        }
        return;
      }

      let key = '';
      try {
        key = dt.getData(LEXICAL_DRAG_BLOCK);
      } catch {
        /* ignore */
      }

      editor.getEditorState().read(
        () => {
          if (!key) {
            const node = $getTopLevelBlockFromDom(event.target, editor);
            if (node) key = node.getKey();
          }
          if (!key) return;

          const node = $getNodeByKey(key);
          const top = $getTopLevelBlockAncestor(node);
          if (!top) return;

          activeDragBlockKey = top.getKey();
          try {
            dt.setData(LEXICAL_DRAG_BLOCK, top.getKey());
          } catch {
            /* ignore */
          }
        },
        { editor },
      );
    };

    const onDragEnd = () => {
      activeDragBlockKey = null;
      hideIndicator();
    };

    const targets = [anchorElem, document].filter(Boolean);
    targets.forEach((target) => {
      target.addEventListener('dragstart', onDragStart, false);
      target.addEventListener('dragend', onDragEnd, false);
    });

    return () => {
      targets.forEach((target) => {
        target.removeEventListener('dragstart', onDragStart, false);
        target.removeEventListener('dragend', onDragEnd, false);
      });
    };
  }, [anchorElem, editor, hideIndicator]);

  useEffect(() => {
    if (!anchorElem) return undefined;

    return mergeRegister(
      editor.registerCommand(
        DRAGOVER_COMMAND,
        (event) => {
          if (!activeDragBlockKey) return false;
          tableBlockDragPointerMove(event.clientX, event.clientY);
          event.preventDefault();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          return true;
        },
        COMMAND_PRIORITY_HIGH,
      ),
      editor.registerCommand(
        DROP_COMMAND,
        (event) => {
          if (!activeDragBlockKey) return false;

          const handled = commitDrop();
          hideIndicator();
          activeDragBlockKey = null;

          if (handled) {
            event.preventDefault();
            return true;
          }
          return false;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
    );
  }, [anchorElem, commitDrop, editor, hideIndicator]);

  return null;
}
