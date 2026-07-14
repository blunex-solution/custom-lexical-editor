/**
 * 기안 모드 — 자동항목 값을 로그인 사용자·채번 규칙 등 컨텍스트로 채움
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getRoot, $isElementNode } from 'lexical';
import { useEffect } from 'react';

import { usePolDraftMode } from '../context/EditorModeContext';
import { resolveAutoFieldDisplayValue } from '../utils/TemplateAutoField';
import { usePolTemplateAutoFieldContext } from '../context/TemplateAutoFieldContext';
import {
  $isTemplateAutoFieldNode,
  TemplateAutoFieldNode,
} from '../nodes/TemplateAutoFieldNode';

function syncAutoFieldValues(editor, context) {
  editor.update(() => {
    const root = $getRoot();
    const stack = [...root.getChildren()];

    while (stack.length) {
      const node = stack.pop();
      if (!node) continue;

      if ($isTemplateAutoFieldNode(node)) {
        const nextValue = resolveAutoFieldDisplayValue(node.getAutoType(), context);
        if (node.getValue() !== nextValue) {
          node.setValue(nextValue);
        }
      }

      if ($isElementNode(node)) {
        stack.push(...node.getChildren());
      }
    }
  });
}

export default function TemplateAutoFieldDraftPlugin() {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const autoContext = usePolTemplateAutoFieldContext();

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }

    syncAutoFieldValues(editor, autoContext);

    return editor.registerMutationListener(TemplateAutoFieldNode, () => {
      syncAutoFieldValues(editor, autoContext);
    });
  }, [autoContext, editor, isDraft]);

  return null;
}
