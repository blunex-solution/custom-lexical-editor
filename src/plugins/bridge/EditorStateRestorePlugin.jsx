import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getRoot } from 'lexical';
import { useLayoutEffect, useRef } from 'react';

import { startHydratingFromSaved } from '../../utils/EditorBootstrap';

/**
 * LexicalComposer 초기화 후 EditorState JSON을 주입 (미리보기 등 HTML 재파싱 없이 문서 복제)
 */
export default function EditorStateRestorePlugin({
  editorStateJson,
  onRestoreFailed,
}) {
  const [editor] = useLexicalComposerContext();
  const appliedKeyRef = useRef('');

  useLayoutEffect(() => {
    const key = (editorStateJson || '').trim();
    if (!key || appliedKeyRef.current === key) {
      return;
    }

    startHydratingFromSaved();

    try {
      const parsed = editor.parseEditorState(key);
      editor.setEditorState(parsed);
      appliedKeyRef.current = key;

      let hasContent = false;
      editor.getEditorState().read(() => {
        hasContent = $getRoot().getChildrenSize() > 0;
      });
      if (!hasContent) {
        onRestoreFailed?.();
      }
    } catch (error) {
      console.error('[EditorStateRestorePlugin] EditorState restore failed', error);
      onRestoreFailed?.();
    }
  }, [editor, editorStateJson, onRestoreFailed]);

  return null;
}
