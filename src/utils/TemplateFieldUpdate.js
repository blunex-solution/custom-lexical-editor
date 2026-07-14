import { $getRoot, $isElementNode } from 'lexical';

/** 속성 패널 메타 수정 — 전체 HTML export·레이아웃 재계산 생략용 */
export const TEMPLATE_FIELD_META_UPDATE_TAG = 'template-field-meta';

/** 블록 이동·구조 재배치 — 편집 중 HTML export·쪽 구분선 재계산 생략용 */
export const STRUCTURAL_MOVE_UPDATE_TAG = 'structural-move';

/** @param {{ tags?: Set<string> }} [payload] */
export function isTemplateFieldMetaUpdate(payload) {
  return shouldDeferHtmlExportForUpdate(payload);
}

/** @param {{ tags?: Set<string> }} [payload] */
export function shouldDeferHtmlExportForUpdate(payload) {
  const tags = payload?.tags;
  if (!tags) {
    return false;
  }
  return (
    tags.has(TEMPLATE_FIELD_META_UPDATE_TAG) || tags.has(STRUCTURAL_MOVE_UPDATE_TAG)
  );
}

/** 속성 패널 갱신 중 — flex 행·wrap node transform 연쇄 억제 */
let templateFieldMetaUpdateDepth = 0;

export function isApplyingTemplateFieldMetaUpdate() {
  return templateFieldMetaUpdateDepth > 0;
}

/** @template T @param {() => T} fn */
export function $inTemplateFieldMetaUpdateScope(fn) {
  templateFieldMetaUpdateDepth += 1;
  try {
    return fn();
  } finally {
    templateFieldMetaUpdateDepth -= 1;
  }
}

import { $isTemplateCheckboxFieldNode } from '../nodes/TemplateCheckboxFieldNode';
import { $isTemplateAutoFieldNode } from '../nodes/TemplateAutoFieldNode';
import { $isTemplateFieldInTableCell } from './TemplateFieldLayout';
import { $isTemplateInputFieldNode } from '../nodes/TemplateInputFieldNode';
import { $isTemplateRadioFieldNode } from '../nodes/TemplateRadioFieldNode';
import { $getApprovalLineWrapMode } from './TemplateApprovalLineBlock';
import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';

/** @returns {import('./TemplateFieldUpdate').TemplateFieldMeta | null} */
export function $readSelectableTemplateField(node) {
  if ($isTemplateCheckboxFieldNode(node)) {
    return {
      nodeKey: node.getKey(),
      type: 'checkbox',
      fieldId: node.getFieldId(),
      label: node.getLabel(),
      options: [...node.getOptions()],
      placeholder: '',
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
      inTableCell: $isTemplateFieldInTableCell(node),
    };
  }

  if ($isTemplateRadioFieldNode(node)) {
    return {
      nodeKey: node.getKey(),
      type: 'radio',
      fieldId: node.getFieldId(),
      label: node.getLabel(),
      options: [...node.getOptions()],
      placeholder: '',
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
      inTableCell: $isTemplateFieldInTableCell(node),
    };
  }

  if ($isTemplateAutoFieldNode(node)) {
    return {
      nodeKey: node.getKey(),
      type: node.getAutoType(),
      fieldId: node.getFieldId(),
      label: '',
      options: [],
      placeholder: '',
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
      inTableCell: $isTemplateFieldInTableCell(node),
    };
  }

  if ($isTemplateInputFieldNode(node)) {
    const fieldType = node.getFieldType();
    return {
      nodeKey: node.getKey(),
      type: fieldType,
      fieldId: node.getFieldId(),
      label: node.getLabel(),
      options: fieldType === 'dropdown' ? [...node.getOptions()] : [],
      placeholder: node.getPlaceholder(),
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
      inTableCell: $isTemplateFieldInTableCell(node),
    };
  }

  if ($isTemplateApprovalLineNode(node)) {
    return {
      nodeKey: node.getKey(),
      type: 'approvalLine',
      fieldId: node.getFieldId(),
      boxName: node.getBoxName(),
      layoutVariant: node.getLayoutVariant(),
      maxApprovers: node.getMaxApprovers(),
      columnPreset: node.getColumnPreset(),
      extraRows: node.getExtraRows(),
      wrapMode: $getApprovalLineWrapMode(node),
      label: node.getBoxName(),
      options: [],
      placeholder: '',
    };
  }

  return null;
}

/**
 * @param {import('lexical').LexicalNode} node
 * @param {{ label?: string, placeholder?: string, options?: string[], fieldWidth?: number | string, fieldAlign?: string, fieldPlacement?: string }} patch
 */
export function $patchSelectableTemplateField(node, patch) {
  if ($isTemplateCheckboxFieldNode(node)) {
    if (patch.label !== undefined) {
      node.setLabel(patch.label);
    }
    if (patch.options !== undefined) {
      node.setOptions(patch.options);
    }
    if (patch.fieldWidth !== undefined) {
      node.setFieldWidth(patch.fieldWidth);
    }
    if (patch.fieldAlign !== undefined) {
      node.setFieldAlign(patch.fieldAlign);
    }
    if (patch.fieldPlacement !== undefined) {
      node.setFieldPlacement(patch.fieldPlacement);
    }
    return true;
  }

  if ($isTemplateRadioFieldNode(node)) {
    if (patch.label !== undefined) {
      node.setLabel(patch.label);
    }
    if (patch.options !== undefined) {
      node.setOptions(patch.options);
    }
    if (patch.fieldWidth !== undefined) {
      node.setFieldWidth(patch.fieldWidth);
    }
    if (patch.fieldAlign !== undefined) {
      node.setFieldAlign(patch.fieldAlign);
    }
    if (patch.fieldPlacement !== undefined) {
      node.setFieldPlacement(patch.fieldPlacement);
    }
    return true;
  }

  if ($isTemplateAutoFieldNode(node)) {
    if (patch.fieldWidth !== undefined) {
      node.setFieldWidth(patch.fieldWidth);
    }
    if (patch.fieldAlign !== undefined) {
      node.setFieldAlign(patch.fieldAlign);
    }
    if (patch.fieldPlacement !== undefined) {
      node.setFieldPlacement(patch.fieldPlacement);
    }
    return true;
  }

  if ($isTemplateInputFieldNode(node)) {
    if (patch.label !== undefined) {
      node.setLabel(patch.label);
    }
    if (patch.placeholder !== undefined) {
      node.setPlaceholder(patch.placeholder);
    }
    if (patch.options !== undefined) {
      node.setOptions(patch.options);
    }
    if (patch.fieldWidth !== undefined) {
      node.setFieldWidth(patch.fieldWidth);
    }
    if (patch.fieldAlign !== undefined) {
      node.setFieldAlign(patch.fieldAlign);
    }
    if (patch.fieldPlacement !== undefined) {
      node.setFieldPlacement(patch.fieldPlacement);
    }
    return true;
  }

  if ($isTemplateApprovalLineNode(node)) {
    if (patch.boxName !== undefined) {
      node.setBoxName(patch.boxName);
    }
    if (patch.layoutVariant !== undefined) {
      node.setLayoutVariant(patch.layoutVariant);
    }
    if (patch.maxApprovers !== undefined) {
      node.setMaxApprovers(patch.maxApprovers);
    }
    if (patch.columnPreset !== undefined) {
      node.setColumnPreset(patch.columnPreset);
    }
    if (patch.extraRows !== undefined) {
      node.setExtraRows(patch.extraRows);
    }
    return true;
  }

  return false;
}

/** @param {import('lexical').LexicalEditor} editor */
export function $findSelectableTemplateFieldByFieldId(editor, fieldId) {
  if (!fieldId) {
    return null;
  }

  let found = null;

  editor.getEditorState().read(() => {
    const stack = [...$getRoot().getChildren()];
    while (stack.length) {
      const node = stack.pop();
      if (!node) continue;

      const meta = $readSelectableTemplateField(node);
      if (meta?.fieldId === fieldId) {
        found = meta;
        break;
      }

      if ($isElementNode(node)) {
        stack.push(...node.getChildren());
      }
    }
  });

  return found;
}
