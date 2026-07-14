/**
 * 표 셀 안 중첩 표 — 같은 셀·다른 셀·본문으로 이동
 */
import {
  $createParagraphNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $isParagraphNode,
} from 'lexical';
import {
  $isTableCellNode,
  $isTableNode,
  getDOMCellFromTarget,
} from '@lexical/table';

import { $getTableBlockDomForNode } from './TableCellWidth';
import { $wrapTableNode } from './TableLayoutUtils';

const TABLE_CELL_CLASS = 'pol-lex-table-cell';
const TABLE_CELL_HEADER_CLASS = 'pol-lex-table-cell-header';

/** 표 셀 안에 있는 표인지 (문단 등 중간 노드 허용) */
export function $getContainingTableCellForTable(tableNode) {
  if (!$isTableNode(tableNode)) return null;
  let current = tableNode;
  while (current) {
    const parent = current.getParent();
    if ($isTableCellNode(parent)) {
      return parent;
    }
    if (!parent || parent.getType() === 'root') {
      return null;
    }
    current = parent;
  }
  return null;
}

export function $isNestedTableNode(node) {
  return $isTableNode(node) && $getContainingTableCellForTable(node) !== null;
}

function getCellChildDom(editor, child) {
  if ($isTableNode(child)) {
    return $getTableBlockDomForNode(child, editor);
  }
  return editor.getElementByKey(child.getKey());
}

function getDraggedTableBlockDom(draggedTableKey, editor) {
  const keyedDom = editor.getElementByKey(draggedTableKey);
  if (keyedDom instanceof HTMLElement) {
    return (
      keyedDom.closest('.pol-lex-table-scroll-wrapper') ||
      (keyedDom.classList?.contains('pol-lex-table') ? keyedDom : keyedDom)
    );
  }

  return editor.getEditorState().read(() => {
    const dragged = $getNodeByKey(draggedTableKey);
    if (!$isTableNode(dragged)) return null;
    return $getTableBlockDomForNode(dragged, editor);
  }, { editor });
}

function isDomInsideDraggedTable(el, draggedTableKey, editor) {
  const tableDom = getDraggedTableBlockDom(draggedTableKey, editor);
  return !!(tableDom instanceof HTMLElement && tableDom.contains(el));
}

function isTableCellDom(el) {
  return (
    el instanceof HTMLElement &&
    (el.classList.contains(TABLE_CELL_CLASS) ||
      el.classList.contains(TABLE_CELL_HEADER_CLASS) ||
      el.tagName === 'TD' ||
      el.tagName === 'TH')
  );
}

function resolveTableCellDomFromElement(el, rootEl, draggedTableKey, editor) {
  if (!(el instanceof HTMLElement) || !rootEl.contains(el)) {
    return null;
  }
  if (isDomInsideDraggedTable(el, draggedTableKey, editor)) {
    return null;
  }

  const cellInfo = getDOMCellFromTarget(el);
  if (
    cellInfo?.elem instanceof HTMLElement &&
    !isDomInsideDraggedTable(cellInfo.elem, draggedTableKey, editor)
  ) {
    return cellInfo.elem;
  }

  let current = el;
  while (current && current !== rootEl) {
    if (isTableCellDom(current)) {
      if (!isDomInsideDraggedTable(current, draggedTableKey, editor)) {
        return current;
      }
      return null;
    }
    current = current.parentElement;
  }

  return null;
}

function findTableCellDomFromPoint(editor, clientX, clientY, draggedTableKey) {
  const rootEl = editor.getRootElement();
  if (!rootEl) return null;

  const elements = document.elementsFromPoint(clientX, clientY);
  for (const el of elements) {
    if (!(el instanceof HTMLElement)) continue;
    const cellDom = resolveTableCellDomFromElement(
      el,
      rootEl,
      draggedTableKey,
      editor,
    );
    if (cellDom) {
      return cellDom;
    }
  }

  return null;
}

function $normalizeCellAfterNestedTableMove(cell) {
  if (!$isTableCellNode(cell)) return;

  const children = [...cell.getChildren()];
  const hasParagraph = children.some($isParagraphNode);
  if (!hasParagraph) {
    cell.append($createParagraphNode());
  }
}

/**
 * @returns {{ mode: 'in-cell', cellKey: string, refChildKey: string | null, insertAfter: boolean, targetDom: HTMLElement } | null}
 */
export function $resolveNestedTableDropAtPoint(
  editor,
  clientX,
  clientY,
  draggedTableKey,
) {
  let result = null;
  const cellDom = findTableCellDomFromPoint(
    editor,
    clientX,
    clientY,
    draggedTableKey,
  );
  if (!cellDom) return null;

  editor.getEditorState().read(
    () => {
      const dragged = $getNodeByKey(draggedTableKey);
      if (!$isNestedTableNode(dragged)) return;

      const cellNode = $getNearestNodeFromDOMNode(cellDom);
      if (!$isTableCellNode(cellNode)) return;

      const sourceCellKey = $getContainingTableCellForTable(dragged)?.getKey();
      const siblings = cellNode
        .getChildren()
        .filter((child) => child.getKey() !== draggedTableKey);

      if (!siblings.length) {
        if (cellNode.getKey() !== sourceCellKey) {
          result = {
            mode: 'in-cell',
            cellKey: cellNode.getKey(),
            refChildKey: null,
            insertAfter: false,
            targetDom: cellDom,
          };
        }
        return;
      }

      let refChild = null;
      let insertAfter = false;

      for (const child of siblings) {
        const childDom = getCellChildDom(editor, child);
        if (!childDom) continue;

        const rect = childDom.getBoundingClientRect();
        if (rect.height <= 0) continue;

        const mid = rect.top + rect.height / 2;
        if (clientY < mid) {
          refChild = child;
          insertAfter = false;
          break;
        }
        refChild = child;
        insertAfter = true;
      }

      if (!refChild) {
        return;
      }

      const prev = refChild.getPreviousSibling();
      const next = refChild.getNextSibling();
      if (
        (!insertAfter && prev?.getKey() === draggedTableKey) ||
        (insertAfter && next?.getKey() === draggedTableKey)
      ) {
        return;
      }

      result = {
        mode: 'in-cell',
        cellKey: cellNode.getKey(),
        refChildKey: refChild.getKey(),
        insertAfter,
        targetDom: cellDom,
      };
    },
    { editor },
  );

  return result;
}

/** editor.update() 안에서 호출 */
export function $commitNestedTableInCellDrop(draggedTableKey, drop) {
  if (!drop || drop.mode !== 'in-cell') return false;

  const dragged = $getNodeByKey(draggedTableKey)?.getLatest();
  if (!$isNestedTableNode(dragged)) return false;

  const sourceCell = $getContainingTableCellForTable(dragged);
  if (!$isTableCellNode(sourceCell)) return false;

  const targetCell = $getNodeByKey(drop.cellKey)?.getLatest();
  if (!$isTableCellNode(targetCell)) return false;

  const refChild = drop.refChildKey
    ? $getNodeByKey(drop.refChildKey)?.getLatest()
    : null;

  if (drop.refChildKey && !refChild) return false;

  dragged.remove();

  if (refChild) {
    if (drop.insertAfter) {
      refChild.insertAfter(dragged);
    } else {
      refChild.insertBefore(dragged);
    }
  } else {
    targetCell.append(dragged);
  }

  $normalizeCellAfterNestedTableMove(sourceCell);
  if (targetCell.getKey() !== sourceCell.getKey()) {
    $normalizeCellAfterNestedTableMove(targetCell);
  }

  return true;
}

export function getNestedTableDropIndicatorRect(
  editor,
  drop,
  refChildDom,
  insertAfter,
) {
  if (!drop?.targetDom) return null;

  const cellRect = drop.targetDom.getBoundingClientRect();
  const lineHeight = 4;
  if (refChildDom) {
    const rect = refChildDom.getBoundingClientRect();
    const top = insertAfter ? rect.bottom : rect.top;
    return {
      top: top - lineHeight / 2,
      left: cellRect.left,
      width: cellRect.width,
      height: lineHeight,
    };
  }

  return {
    top: cellRect.top,
    left: cellRect.left,
    width: cellRect.width,
    height: lineHeight,
  };
}

/** editor.update() 안에서 호출 — 중첩 표를 본문(최상위) 블록 사이로 이동 */
export function $commitNestedTableToBlockDrop(
  draggedTableKey,
  targetKey,
  insertAfter,
) {
  const dragged = $getNodeByKey(draggedTableKey)?.getLatest();
  if (!$isNestedTableNode(dragged)) return false;

  const target = $getNodeByKey(targetKey)?.getLatest();
  if (!target || dragged.getKey() === target.getKey()) return false;

  const sourceCell = $getContainingTableCellForTable(dragged);
  if (!$isTableCellNode(sourceCell)) return false;

  const wrap = $wrapTableNode(dragged, 'block');
  if (!wrap) return false;

  wrap.remove();

  if (insertAfter) {
    target.insertAfter(wrap);
  } else {
    target.insertBefore(wrap);
  }

  $normalizeCellAfterNestedTableMove(sourceCell);
  return true;
}

export function getNestedTableDropRefChildDom(editor, drop) {
  if (!drop?.refChildKey) return null;
  return editor.getEditorState().read(() => {
    const ref = $getNodeByKey(drop.refChildKey);
    if (!ref) return null;
    return getCellChildDom(editor, ref);
  }, { editor });
}
