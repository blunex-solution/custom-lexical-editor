/**
 * 삭제 표시 셀에 DOM 클래스 동기화 (점선 테두리)
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $isTableCellNode, TableCellNode } from '@lexical/table';
import { $getRoot, $isElementNode } from 'lexical';
import { useEffect } from 'react';

import { isEditorComposing } from '../utils/EditorComposition';
import { $isPolCellDeleted } from '../utils/TableCellDelete';

function syncDeletedCellDom(editor) {
  const root = $getRoot();
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;
    if ($isTableCellNode(node)) {
      const el = editor.getElementByKey(node.getKey());
      if (el) {
        const deleted = $isPolCellDeleted(node);
        el.classList.toggle('pol-lex-table-cell--deleted', deleted);
        if (deleted) {
          el.dataset.polCellDeleted = '1';
        } else {
          delete el.dataset.polCellDeleted;
        }
      }
    }
    if ($isElementNode(node)) {
      const children = node.getChildren();
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push(children[i]);
      }
    }
  }
}

export default function TableCellDeletedPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerMutationListener(
      TableCellNode,
      () => {
        if (isEditorComposing(editor)) return;
        editor.getEditorState().read(
          () => {
            syncDeletedCellDom(editor);
          },
          { editor }
        );
      },
      { skipInitialization: false }
    );
  }, [editor]);

  return null;
}
