import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLayoutEffect, useRef } from 'react';

import { scheduleHydrateEditorMetaFromSavedHtml } from '../../utils/EditorMetaHydrate';

/**
 * EditorState JSON 복원 후 — 저장 HTML에 담긴 표·결재선 크기·셀 메타를 반영
 */
export default function EditorStateMetaHydratePlugin({ html }) {
  const [editor] = useLexicalComposerContext();
  const appliedKeyRef = useRef('');

  useLayoutEffect(() => {
    const key = (html || '').trim();
    if (!key || appliedKeyRef.current === key) {
      return;
    }
    appliedKeyRef.current = key;

    scheduleHydrateEditorMetaFromSavedHtml(editor, key);
  }, [editor, html]);

  return null;
}
