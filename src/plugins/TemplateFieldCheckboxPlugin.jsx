/**
 * 양식 기본항목 체크박스 — DecoratorNode 호스트 레이아웃 보정
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import { usePolDraftMode } from '../context/EditorModeContext';
import { scheduleHydrateTemplateCheckboxFields } from '../utils/TemplateFieldCheckbox';

function stopCheckboxPointerBubble(event) {
  const target = event.target;
  if (
    target instanceof Element &&
    (target.closest('.pol-template-field-checkbox') ||
      target.closest('.pol-template-checkbox-field-host'))
  ) {
    event.stopPropagation();
  }
}

export default function TemplateFieldCheckboxPlugin() {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();

  useEffect(() => {
    scheduleHydrateTemplateCheckboxFields(editor);

    if (!isDraft) {
      return undefined;
    }

    const unregisterRoot = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }

      rootElement.addEventListener('mousedown', stopCheckboxPointerBubble, true);
      rootElement.addEventListener('pointerdown', stopCheckboxPointerBubble, true);
      rootElement.addEventListener('pointerup', stopCheckboxPointerBubble, true);

      return () => {
        rootElement.removeEventListener('mousedown', stopCheckboxPointerBubble, true);
        rootElement.removeEventListener('pointerdown', stopCheckboxPointerBubble, true);
        rootElement.removeEventListener('pointerup', stopCheckboxPointerBubble, true);
      };
    });

    return () => {
      unregisterRoot();
    };
  }, [editor, isDraft]);

  return null;
}
