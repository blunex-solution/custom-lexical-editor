/**
 * 표 열 합계 — 숫자·금액·숫자형 텍스트 필드 변경 시 합계 필드 자동 갱신
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import { registerUpdateListenerUnlessComposing } from '../utils/EditorComposition';
import { usePolDraftMode } from '../context/EditorModeContext';
import { isTemplateContentFieldFocused } from '../utils/TemplateContentFocus';
import {
  $recalculateAllTableSumFields,
  TABLE_SUM_UPDATE_TAG,
} from '../utils/TemplateTableSum';

export default function TemplateTableSumPlugin() {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }

    let frame = 0;
    const schedule = () => {
      if (frame) {
        cancelAnimationFrame(frame);
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        editor.update(
          () => {
            $recalculateAllTableSumFields();
          },
          { tag: TABLE_SUM_UPDATE_TAG },
        );
      });
    };

    schedule();

    const unregister = registerUpdateListenerUnlessComposing(editor, (payload) => {
      if (payload?.tags?.has(TABLE_SUM_UPDATE_TAG)) {
        return;
      }
      if (isTemplateContentFieldFocused()) {
        return;
      }
      schedule();
    });

    return () => {
      unregister();
      if (frame) {
        cancelAnimationFrame(frame);
      }
    };
  }, [editor, isDraft]);

  return null;
}
