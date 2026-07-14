/** @typedef {'left' | 'center' | 'right'} InlineImageAlign */

import { $getSelection, $isNodeSelection } from 'lexical';
import { $getTableCellNodeFromLexicalNode } from '@lexical/table';

import { $isInlineImageNode } from '../nodes/InlineImageNode';

export const INLINE_IMAGE_ALIGN_OPTIONS = [
  { id: 'left', label: '좌' },
  { id: 'center', label: '가운데' },
  { id: 'right', label: '우' },
];

export function normalizeInlineImageAlign(value) {
  if (value === 'center' || value === 'right') return value;
  return 'left';
}

export function getInlineImageAlignMargins(align) {
  switch (normalizeInlineImageAlign(align)) {
    case 'center':
      return { marginLeft: 'auto', marginRight: 'auto' };
    case 'right':
      return { marginLeft: 'auto', marginRight: '0' };
    default:
      return { marginLeft: '0', marginRight: 'auto' };
  }
}

/** NodeSelection — 표 셀 안 인라인 이미지 */
export function $getSelectedInlineImageInTable(editor) {
  const selection = $getSelection();
  if (!$isNodeSelection(selection)) {
    return null;
  }

  for (const node of selection.getNodes()) {
    if ($isInlineImageNode(node) && $getTableCellNodeFromLexicalNode(node)) {
      return node;
    }
  }
  return null;
}

export function currentInlineImageAlignInTable(editor) {
  return editor.getEditorState().read(() => {
    const node = $getSelectedInlineImageInTable(editor);
    return node ? normalizeInlineImageAlign(node.getAlign()) : null;
  }, { editor });
}

export function mapCellAlignToImageAlign(cellAlign) {
  if (cellAlign === 'center' || cellAlign === 'right') {
    return cellAlign;
  }
  return 'left';
}

/** NodeSelection에 인라인 이미지가 있으면 해당 이미지 정렬 */
export function $applyInlineImageAlignToSelection(align) {
  const selection = $getSelection();
  if (!$isNodeSelection(selection)) {
    return false;
  }

  let changed = false;
  for (const node of selection.getNodes()) {
    if ($isInlineImageNode(node)) {
      node.setAlign(align);
      changed = true;
    }
  }
  return changed;
}

export function applyInlineImageAlign(editor, align) {
  let applied = false;
  editor.update(() => {
    applied = $applyInlineImageAlignToSelection(align);
  });
  return applied;
}
