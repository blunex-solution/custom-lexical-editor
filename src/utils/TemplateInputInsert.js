import { TEMPLATE_INPUT_FIELD_TYPES } from './TemplateInputField';
import { $createTemplateInputFieldNode } from '../nodes/TemplateInputFieldNode';
import { $embedTemplateFieldInApprovalLine } from './ApprovalLineEmbeddedField';
import { $resolveTemplateFieldInsertLayout } from './TemplateFieldLayout';
import { $insertTemplateDecoratorNode } from './TemplateFieldInsert';

/** @param {import('lexical').LexicalEditor} editor */
export function $insertTemplateInputField(editor, field) {
  const fieldType = field?.type;
  if (!TEMPLATE_INPUT_FIELD_TYPES.has(fieldType)) {
    return;
  }

  editor.update(() => {
    if ($embedTemplateFieldInApprovalLine(field)) {
      return;
    }

    const { fieldPlacement, fieldWidth, fieldAlign } =
      $resolveTemplateFieldInsertLayout(fieldType);

    const node = $createTemplateInputFieldNode({
      fieldId: field?.id || '',
      fieldType,
      label: field?.label || '',
      placeholder: field?.placeholder || '',
      options: Array.isArray(field?.options) ? field.options.map(String) : [],
      value: '',
      valueEnd: '',
      fieldPlacement,
      fieldWidth,
      fieldAlign,
    });

    $insertTemplateDecoratorNode(node);
  });
}
