/**
 * 양식 기본항목 — 라디오 필드 DOM 이벤트 보정
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import { usePolDraftMode } from '../context/EditorModeContext';

function stopRadioPointerBubble(event) {
  const target = event.target;
  if (
    target instanceof Element &&
    (target.closest('.pol-template-field-radio') ||
      target.closest('.pol-template-radio-field-host'))
  ) {
    event.stopPropagation();
  }
}

export default function TemplateRadioFieldPlugin() {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }

    const unregisterRoot = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }

      rootElement.addEventListener('mousedown', stopRadioPointerBubble, true);
      rootElement.addEventListener('pointerdown', stopRadioPointerBubble, true);

      return () => {
        rootElement.removeEventListener('mousedown', stopRadioPointerBubble, true);
        rootElement.removeEventListener('pointerdown', stopRadioPointerBubble, true);
      };
    });

    return () => {
      unregisterRoot();
    };
  }, [editor, isDraft]);

  return null;
}
