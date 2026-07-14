/**
 * 표 셀 대각선 — HTML import 시 DOM에서 스토어 복원 + DOM 동기화
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { TableCellNode } from '@lexical/table';
import { useEffect } from 'react';

import {
  applyCellDiagonalToElement,
  getPolTableCellDiagonalStore,
  readCellDiagonalFromDom,
} from '../utils/TableCellDiagonal';

export default function TableCellDiagonalPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const unregisterMutation = editor.registerMutationListener(
      TableCellNode,
      (mutations) => {
        const store = getPolTableCellDiagonalStore(editor);

        editor.getEditorState().read(() => {
          for (const [nodeKey, mutation] of mutations) {
            if (mutation === 'destroyed') {
              store.delete(nodeKey);
              continue;
            }

            if (mutation !== 'created' && mutation !== 'updated') {
              continue;
            }

            const el = editor.getElementByKey(nodeKey);
            if (!el) {
              continue;
            }

            if (mutation === 'created' && !store.has(nodeKey)) {
              const fromDom = readCellDiagonalFromDom(el);
              if (fromDom) {
                store.set(nodeKey, true);
              }
            }

            applyCellDiagonalToElement(el, !!store.get(nodeKey));
          }
        }, { editor });
      },
      { skipInitialization: false },
    );

    return () => {
      unregisterMutation();
    };
  }, [editor]);

  return null;
}
