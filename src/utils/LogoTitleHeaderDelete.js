/**
 * 로고 + 가운데 양식 제목 블록 삭제
 */
import { $getNearestNodeFromDOMNode } from 'lexical';

import { $isLayoutContainerNode } from '../nodes/LayoutContainerNode';
import {
  findLogoTitleHeaderContainerFromDom,
  isLogoTitleHeaderContainer,
} from './LogoTitleHeaderLayout';

/** @param {import('lexical').LexicalEditor} editor */
export function deleteLogoTitleHeaderFromDom(editor, containerEl) {
  if (!(containerEl instanceof HTMLElement)) {
    return false;
  }
  if (!isLogoTitleHeaderContainer(containerEl)) {
    return false;
  }

  let removed = false;
  editor.update(() => {
    const node = $getNearestNodeFromDOMNode(containerEl);
    if (!$isLayoutContainerNode(node)) {
      return;
    }
    node.remove();
    removed = true;
  });

  return removed;
}

/** @param {import('lexical').LexicalEditor} editor */
export function deleteLogoTitleHeaderFromTarget(editor, target) {
  const container = findLogoTitleHeaderContainerFromDom(target);
  if (!container) {
    return false;
  }
  return deleteLogoTitleHeaderFromDom(editor, container);
}
