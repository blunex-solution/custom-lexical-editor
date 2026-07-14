import { $createTemplateRadioFieldNode } from '../nodes/TemplateRadioFieldNode';
import { $embedTemplateFieldInApprovalLine } from './ApprovalLineEmbeddedField';
import { $resolveTemplateFieldInsertLayout } from './TemplateFieldLayout';
import { $insertTemplateDecoratorNode } from './TemplateFieldInsert';

/** @param {import('lexical').LexicalEditor} editor */
export function $insertTemplateRadioField(editor, field) {
  const options = Array.isArray(field?.options)
    ? field.options.map(String).filter(Boolean)
    : ['A', 'B'];

  editor.update(() => {
    if ($embedTemplateFieldInApprovalLine(field)) {
      return;
    }

    const { fieldPlacement, fieldWidth, fieldAlign } =
      $resolveTemplateFieldInsertLayout('radio');

    const node = $createTemplateRadioFieldNode({
      fieldId: field?.id || '',
      label: field?.label || '',
      options,
      selectedValue: '',
      fieldPlacement,
      fieldWidth,
      fieldAlign,
    });

    $insertTemplateDecoratorNode(node);
  });
}
