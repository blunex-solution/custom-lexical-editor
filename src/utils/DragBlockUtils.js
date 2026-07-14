import { $isTableNode } from '@lexical/table';
import { $findMatchingParent } from '@lexical/utils';
import { $getNearestNodeFromDOMNode, $getNodeByKey, $getRoot } from 'lexical';

import { $isLayoutContainerNode } from '../nodes/LayoutContainerNode';
import {
  $wrapTemplateApprovalLineNode,
} from './TemplateApprovalLineBlock';
import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';
import {
  $createTableFlexRowNode,
  $isTableFlexRowNode,
} from '../nodes/TableFlexRowNode';
import {
  $groupInlineTableWrap,
  $wrapTableNode,
} from './TableLayoutUtils';
import {
  $applyFlexSideBySideLayout,
  $extractWrapFromFlexRow,
  $wrapContainsApprovalLine,
  $wrapContainsTable,
} from './TableApprovalPairUtils';
import { $isTableWrapNode } from '../nodes/TableWrapNode';

export {
  $extractWrapFromFlexRow,
  $wrapContainsApprovalLine,
  $wrapContainsTable,
} from './TableApprovalPairUtils';

/** @returns {import('lexical').LexicalNode | null} */
export function $getTopLevelBlockAncestor(node) {
  if (!node) return null;
  let current = node;
  while (current) {
    const parent = current.getParent();
    if (!parent || parent.getType() === 'root') {
      return current;
    }
    current = parent;
  }
  return null;
}

/**
 * 이동·크기 조절 UI용 블록 — flex 행 안에서는 wrap(표/결재선) 단위
 * @returns {import('lexical').LexicalNode | null}
 */
export function $getBlockControlAncestor(node) {
  if (!node) return null;

  const docHeaderRow = $findMatchingParent(node, (candidate) => {
    return $isTableFlexRowNode(candidate) && candidate.isDocHeaderRow();
  });
  if (docHeaderRow) {
    return docHeaderRow;
  }

  let current = node;
  while (current) {
    if ($isTableWrapNode(current)) {
      const parent = current.getParent();
      if (
        !parent ||
        parent.getType() === 'root' ||
        $isTableFlexRowNode(parent)
      ) {
        return current;
      }
    }
    current = current.getParent();
  }

  return $getTopLevelBlockAncestor(node);
}

/** @returns {import('lexical').LexicalNode | null} */
export function $getTopLevelBlockFromDom(dom, editor) {
  if (!dom) return null;
  let el = dom;
  const rootEl = editor.getRootElement();
  while (el && el !== rootEl) {
    const node = $getNearestNodeFromDOMNode(el);
    if (node) {
      const top = $getTopLevelBlockAncestor(node);
      if (top) return top;
    }
    el = el.parentElement;
  }
  return null;
}

/** 최상위 블록의 화면용 DOM (표는 scroll-wrapper 기준) */
export function getTopLevelBlockDom(editor, nodeKey) {
  const el = editor.getElementByKey(nodeKey);
  if (!el) return null;

  if (
    el.classList?.contains('pol-lex-table-scroll-wrapper') ||
    el.classList?.contains('pol-lex-table-wrap') ||
    el.classList?.contains('pol-lex-table-flex-row')
  ) {
    return el;
  }

  return (
    el.querySelector?.('.pol-lex-table-scroll-wrapper') ||
    el.querySelector?.('.pol-lex-table-wrap') ||
    el
  );
}

const DROP_HIT_SKIP_SELECTOR =
  '.pol-lex-table-block-control, .pol-lex-table-drop-indicator, .pol-lex-form-block-control, .pol-lex-logo-title-header-control';

/**
 * 포인터 좌표로 드롭 대상 최상위 블록 탐색
 * @returns {{ targetKey: string, targetNode: import('lexical').LexicalNode, targetDom: HTMLElement, insertAfter: boolean } | null}
 */
export function $resolveBlockDropAtPoint(editor, clientX, clientY, excludeKey = null) {
  const root = editor.getRootElement();
  if (!root) return null;

  let hitEl = null;
  const hits = document.elementsFromPoint(clientX, clientY);
  for (let index = 0; index < hits.length; index += 1) {
    const hit = hits[index];
    if (!(hit instanceof HTMLElement)) continue;
    if (!root.contains(hit)) continue;
    if (hit.closest(DROP_HIT_SKIP_SELECTOR)) continue;
    hitEl = hit;
    break;
  }

  return editor.getEditorState().read(() => {
    let matchedKey = null;
    let targetDom = null;
    let insertAfter = false;

    if (hitEl) {
      const top = $getTopLevelBlockFromDom(hitEl, editor);
      if (top) {
        const key = top.getKey();
        if (!excludeKey || key !== excludeKey) {
          matchedKey = key;
          targetDom = getTopLevelBlockDom(editor, key);
          if (targetDom) {
            const rect = targetDom.getBoundingClientRect();
            insertAfter = clientY >= rect.top + rect.height / 2;
          }
        }
      }
    }

    if (!matchedKey) {
      const keys = $getRoot().getChildrenKeys();
      if (!keys.length) return null;

      const y = clientY;
      const firstDom = getTopLevelBlockDom(editor, keys[0]);
      const lastDom = getTopLevelBlockDom(editor, keys[keys.length - 1]);

      if (firstDom) {
        const firstRect = firstDom.getBoundingClientRect();
        if (y < firstRect.top) {
          matchedKey = keys[0];
          insertAfter = false;
          targetDom = firstDom;
        }
      }

      if (!matchedKey && lastDom) {
        const lastRect = lastDom.getBoundingClientRect();
        if (y > lastRect.bottom) {
          matchedKey = keys[keys.length - 1];
          insertAfter = true;
          targetDom = lastDom;
        }
      }
    }

    if (!matchedKey || !targetDom) return null;
    if (excludeKey && matchedKey === excludeKey) return null;

    const targetNode = $getNodeByKey(matchedKey);
    if (!targetNode) return null;

    return {
      targetKey: matchedKey,
      targetNode,
      targetDom,
      insertAfter,
    };
  }, { editor });
}

export function $isTableDragBlock(node) {
  if (!node) return false;
  return (
    $isTableWrapNode(node) ||
    $isTableFlexRowNode(node) ||
    $isTableNode(node) ||
    $isLayoutContainerNode(node) ||
    $isTemplateApprovalLineNode(node)
  );
}

/** @returns {import('../nodes/TableWrapNode').TableWrapNode | null} */
export function $normalizeToInlineTableWrap(node) {
  if (!node) return null;
  const latest = node.getLatest();
  if ($isTableWrapNode(latest)) {
    if (latest.getMode() !== 'inline') {
      latest.setMode('inline');
    }
    return latest;
  }
  if ($isTableNode(latest)) {
    return $wrapTableNode(latest, 'inline');
  }
  if ($isTableFlexRowNode(latest)) {
    const first = latest.getChildren().find($isTableWrapNode);
    return first || null;
  }
  if ($isTemplateApprovalLineNode(latest)) {
    return $wrapTemplateApprovalLineNode(latest, 'inline');
  }
  return null;
}

/**
 * 표 블록을 대상 표 옆(왼쪽/오른쪽)에 드롭
 * @param {'left'|'right'} side
 */
export function $dropTableBlockBeside(draggedBlock, targetBlock, side) {
  if (!draggedBlock || !targetBlock || draggedBlock === targetBlock) {
    return false;
  }

  if ($isLayoutContainerNode(targetBlock)) {
    return false;
  }

  if ($isTableFlexRowNode(draggedBlock)) {
    const draggedRow = draggedBlock.getLatest();
    const targetTop = $getTopLevelBlockAncestor(targetBlock.getLatest()) || targetBlock.getLatest();
    if (!targetTop || draggedRow.getKey() === targetTop.getKey()) {
      return false;
    }

    draggedRow.remove();
    if (side === 'left') {
      targetTop.insertBefore(draggedRow);
    } else {
      targetTop.insertAfter(draggedRow);
    }
    return true;
  }

  let draggedWrap = $normalizeToInlineTableWrap(draggedBlock);

  let targetWrap = $normalizeToInlineTableWrap(targetBlock);
  if ($isTableFlexRowNode(targetBlock)) {
    return false;
  }

  if (!draggedWrap || !targetWrap) {
    return false;
  }

  const draggedLatest = draggedWrap.getLatest();
  const targetLatest = targetWrap.getLatest();

  if (draggedLatest === targetLatest) {
    return false;
  }

  const mixesTableAndApprovalLine =
    $wrapContainsTable(draggedLatest) !== $wrapContainsTable(targetLatest);

  if (mixesTableAndApprovalLine) {
    return $applyFlexSideBySideLayout(draggedLatest, targetLatest, side);
  }

  draggedLatest.remove();

  let row = targetLatest.getParent();
  if (!$isTableFlexRowNode(row)) {
    row = $createTableFlexRowNode();
    targetLatest.replace(row);
    row.append(targetLatest);
  }

  if (side === 'left') {
    targetLatest.insertBefore(draggedLatest);
  } else {
    targetLatest.insertAfter(draggedLatest);
  }

  $groupInlineTableWrap(draggedLatest);
  $groupInlineTableWrap(targetLatest);
  return true;
}
