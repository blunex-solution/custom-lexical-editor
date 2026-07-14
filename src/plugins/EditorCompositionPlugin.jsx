/**
 * contenteditable IME 조합 상태 추적 — document capture + root 양쪽에서 감지
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import {
  isTargetInsideEditor,
  setEditorComposing,
} from '../utils/EditorComposition';

export default function EditorCompositionPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const onCompositionStart = (event) => {
      if (!isTargetInsideEditor(editor, event.target)) return;
      setEditorComposing(editor, true);
    };

    const onCompositionEnd = (event) => {
      if (!isTargetInsideEditor(editor, event.target)) return;
      setEditorComposing(editor, false);
    };

    document.addEventListener('compositionstart', onCompositionStart, true);
    document.addEventListener('compositionend', onCompositionEnd, true);
    document.addEventListener('compositioncancel', onCompositionEnd, true);

    const removeRootListener = editor.registerRootListener((rootElement) => {
      if (!rootElement) return undefined;

      rootElement.addEventListener('compositionstart', onCompositionStart);
      rootElement.addEventListener('compositionend', onCompositionEnd);
      rootElement.addEventListener('compositioncancel', onCompositionEnd);

      return () => {
        rootElement.removeEventListener('compositionstart', onCompositionStart);
        rootElement.removeEventListener('compositionend', onCompositionEnd);
        rootElement.removeEventListener('compositioncancel', onCompositionEnd);
      };
    });

    return () => {
      document.removeEventListener('compositionstart', onCompositionStart, true);
      document.removeEventListener('compositionend', onCompositionEnd, true);
      document.removeEventListener('compositioncancel', onCompositionEnd, true);
      removeRootListener();
      setEditorComposing(editor, false);
    };
  }, [editor]);

  return null;
}
