import { isTemplateAutoFieldType } from './TemplateAutoField';
import { $createTemplateAutoFieldNode } from '../nodes/TemplateAutoFieldNode';
import { $embedTemplateFieldInApprovalLine } from './ApprovalLineEmbeddedField';
import { $resolveTemplateFieldInsertLayout } from './TemplateFieldLayout';
import { $insertTemplateDecoratorNode } from './TemplateFieldInsert';

/** @param {import('lexical').LexicalEditor} editor */
export function $insertTemplateAutoField(editor, field) {
  const autoType = field?.type;
  if (!isTemplateAutoFieldType(autoType)) {
    return;
  }

  editor.update(() => {
    if ($embedTemplateFieldInApprovalLine(field)) {
      return;
    }

    const { fieldPlacement, fieldWidth, fieldAlign } =
      $resolveTemplateFieldInsertLayout(autoType);

    const node = $createTemplateAutoFieldNode({
      fieldId: field?.id || '',
      autoType,
      value: '',
      fieldPlacement,
      fieldWidth,
      fieldAlign,
    });

    $insertTemplateDecoratorNode(node);
  });
}
