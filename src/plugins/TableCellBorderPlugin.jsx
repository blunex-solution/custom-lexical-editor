/**
 * 표 셀 테두리 — HTML import 시 DOM에서 스토어 복원, DOM 클래스 동기화
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { TableCellNode } from '@lexical/table';
import { useEffect } from 'react';

import {
  applyBorderStyleToElement,
  getPolTableCellBorderStore,
  readBorderStyleFromDom,
} from '../utils/TableCellBorder';

export default function TableCellBorderPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerMutationListener(
      TableCellNode,
      (mutations) => {
        const store = getPolTableCellBorderStore(editor);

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
              const fromDom = readBorderStyleFromDom(el);
              if (fromDom) {
                store.set(nodeKey, fromDom);
              }
            }

            applyBorderStyleToElement(el, store.get(nodeKey));
          }
        }, { editor });
      },
      { skipInitialization: false },
    );
  }, [editor]);

  return null;
}
