/**
 * 사용자가 에디터 영역을 스크롤할 때 Lexical selection 동기화가
 * scrollIntoViewIfNeeded로 스크롤을 되돌리지 않도록 보호
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import {
  isEditorUserScrolling,
  markEditorUserScroll,
  restoreEditorScrollIfUserScrolling,
} from '../utils/EditorScrollGuard';

export default function EditorScrollGuardPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }

      const scrollParent = rootElement.closest('.pol-lexical-inner');
      if (!(scrollParent instanceof HTMLElement)) {
        return undefined;
      }

      const onUserScroll = () => {
        markEditorUserScroll(editor, scrollParent);
      };

      scrollParent.addEventListener('scroll', onUserScroll, { passive: true });
      scrollParent.addEventListener('wheel', onUserScroll, { passive: true });
      scrollParent.addEventListener('touchmove', onUserScroll, { passive: true });

      const unregisterUpdate = editor.registerUpdateListener(() => {
        if (!isEditorUserScrolling(editor)) {
          return;
        }
        requestAnimationFrame(() => {
          restoreEditorScrollIfUserScrolling(editor);
        });
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            restoreEditorScrollIfUserScrolling(editor);
          });
        });
      });

      return () => {
        scrollParent.removeEventListener('scroll', onUserScroll);
        scrollParent.removeEventListener('wheel', onUserScroll);
        scrollParent.removeEventListener('touchmove', onUserScroll);
        unregisterUpdate();
      };
    });
  }, [editor]);

  return null;
}
