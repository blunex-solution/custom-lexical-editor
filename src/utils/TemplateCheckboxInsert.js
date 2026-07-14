import { $createTemplateCheckboxFieldNode } from '../nodes/TemplateCheckboxFieldNode';
import { $embedTemplateFieldInApprovalLine } from './ApprovalLineEmbeddedField';
import { $resolveTemplateFieldInsertLayout } from './TemplateFieldLayout';
import { $insertTemplateDecoratorNode } from './TemplateFieldInsert';

/** @param {import('lexical').LexicalEditor} editor */
export function $insertTemplateCheckboxField(editor, field) {
  const options = Array.isArray(field?.options)
    ? field.options.map(String).filter(Boolean)
    : ['A', 'B'];

  editor.update(() => {
    if ($embedTemplateFieldInApprovalLine(field)) {
      return;
    }

    const { fieldPlacement, fieldWidth, fieldAlign } =
      $resolveTemplateFieldInsertLayout('checkbox');

    const node = $createTemplateCheckboxFieldNode({
      fieldId: field?.id || '',
      label: '',
      options,
      checkedLabels: [],
      fieldPlacement,
      fieldWidth,
      fieldAlign,
    });

    $insertTemplateDecoratorNode(node);
  });
}
