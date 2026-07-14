/**
 * 기안 모드 — 템플릿 필드 값 수집
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getRoot, $isElementNode } from 'lexical';
import { useEffect, useRef } from 'react';

import { registerUpdateListenerUnlessComposing } from '../utils/EditorComposition';
import { usePolApprovalDraftValues } from '../context/ApprovalDraftContext';
import { usePolDraftMode } from '../context/EditorModeContext';
import { $isTemplateAutoFieldNode } from '../nodes/TemplateAutoFieldNode';
import { $isTemplateCheckboxFieldNode } from '../nodes/TemplateCheckboxFieldNode';
import { $isTemplateInputFieldNode } from '../nodes/TemplateInputFieldNode';
import { $isTemplateRadioFieldNode } from '../nodes/TemplateRadioFieldNode';

function collectTemplateValuesFromEditorState(editor) {
  /** @type {Record<string, unknown>} */
  const values = {};

  editor.getEditorState().read(() => {
    const root = $getRoot();
    const stack = [...root.getChildren()];

    while (stack.length) {
      const node = stack.pop();
      if (!node) continue;

      if ($isTemplateInputFieldNode(node)) {
        if (node.getFieldType() === 'period') {
          values[node.getFieldId()] = {
            start: node.getValue(),
            end: node.getValueEnd(),
          };
        } else {
          values[node.getFieldId()] = node.getValue();
        }
      } else if ($isTemplateCheckboxFieldNode(node)) {
        values[node.getFieldId()] = node.getCheckedLabels();
      } else if ($isTemplateRadioFieldNode(node)) {
        values[node.getFieldId()] = node.getSelectedValue();
      } else if ($isTemplateAutoFieldNode(node)) {
        values[node.getFieldId()] = node.getValue();
      }

      if ($isElementNode(node)) {
        stack.push(...node.getChildren());
      }
    }
  });

  return values;
}

export default function TemplateValuesPlugin({ onTemplateValuesChange }) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const templateValues = usePolApprovalDraftValues();
  const callbackRef = useRef(onTemplateValuesChange);
  const lastJsonRef = useRef('');
  const templateValuesRef = useRef(templateValues);
  templateValuesRef.current = templateValues;

  useEffect(() => {
    callbackRef.current = onTemplateValuesChange;
  }, [onTemplateValuesChange]);

  useEffect(() => {
    if (!isDraft || !callbackRef.current) {
      return undefined;
    }

    const emit = () => {
      const fromNodes = collectTemplateValuesFromEditorState(editor);
      const merged = {
        ...templateValuesRef.current,
        ...fromNodes,
      };
      const json = JSON.stringify(merged);
      if (json === lastJsonRef.current) {
        return;
      }
      lastJsonRef.current = json;
      callbackRef.current?.(merged);
    };

    emit();

    return registerUpdateListenerUnlessComposing(editor, () => {
      emit();
    });
  }, [editor, isDraft]);

  return null;
}
