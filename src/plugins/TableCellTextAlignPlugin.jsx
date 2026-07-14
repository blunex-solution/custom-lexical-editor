/**
 * 표 셀 글자 정렬 — HTML import 시 DOM에서 스토어 복원
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { TableCellNode } from '@lexical/table';
import { useEffect } from 'react';

import {
  applyTextAlignToElement,
  getPolTableCellTextAlignStore,
  POL_TABLE_CELL_ALIGN_LEFT,
  readTextAlignFromDom,
} from '../utils/TableCellTextAlign';

export default function TableCellTextAlignPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerMutationListener(
      TableCellNode,
      (mutations) => {
        const store = getPolTableCellTextAlignStore(editor);

        editor.getEditorState().read(() => {
          for (const [nodeKey, mutation] of mutations) {
            if (mutation === 'destroyed') {
              store.delete(nodeKey);
              continue;
            }

            if (mutation !== 'created') {
              continue;
            }

            const el = editor.getElementByKey(nodeKey);
            if (!el) continue;

            if (!store.has(nodeKey)) {
              const fromDom = readTextAlignFromDom(el);
              if (fromDom && fromDom !== POL_TABLE_CELL_ALIGN_LEFT) {
                store.set(nodeKey, fromDom);
              }
            }

            applyTextAlignToElement(el, store.get(nodeKey));
          }
        }, { editor });
      },
      { skipInitialization: false },
    );
  }, [editor]);

  return null;
}
