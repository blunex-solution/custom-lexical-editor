/** 양식 필드 — 본문(표 밖) 너비·정렬·인라인 배치 */

import { $getTableCellNodeFromLexicalNode } from '@lexical/table';
import { $getSelection, $isParagraphNode, $isRangeSelection, $isTextNode } from 'lexical';

import { TEMPLATE_AUTO_FIELD_TYPES } from './TemplateAutoField';

export const TEMPLATE_FIELD_PLACEMENT_BLOCK = 'block';
export const TEMPLATE_FIELD_PLACEMENT_INLINE = 'inline';

export const TEMPLATE_FIELD_PLACEMENT_OPTIONS = [
  { value: TEMPLATE_FIELD_PLACEMENT_BLOCK, label: '블록 (줄 전체)' },
  { value: TEMPLATE_FIELD_PLACEMENT_INLINE, label: '같은 줄 (텍스트 옆)' },
];

export const TEMPLATE_FIELD_WIDTH_OPTIONS = [
  { value: '100', label: '전체 (100%)' },
  { value: '75', label: '75%' },
  { value: '50', label: '50%' },
  { value: '33', label: '33%' },
  { value: '25', label: '25%' },
];

export const TEMPLATE_FIELD_INLINE_WIDTH_OPTIONS = [
  { value: '8', label: '짧게 (8자)' },
  { value: '12', label: '보통 (12자)' },
  { value: '20', label: '길게 (20자)' },
  { value: '30', label: '매우 길게 (30자)' },
];

export const INLINE_PLACEMENT_FIELD_TYPES = new Set([
  'text',
  'date',
  'time',
  'period',
  'number',
  'currency',
  'dropdown',
  'checkbox',
  'radio',
  ...TEMPLATE_AUTO_FIELD_TYPES,
]);

/** 속성 패널 — 너비·정렬만 (인라인 배치 불가) */
export const BLOCK_LAYOUT_ONLY_FIELD_TYPES = new Set(['title', 'content']);

/** 속성 패널 — 레이아웃 편집 제외 */
export const NO_BODY_LAYOUT_FIELD_TYPES = new Set(['sum', 'approvalLine']);

export const TEMPLATE_FIELD_ALIGN_OPTIONS = [
  { id: 'left', label: '왼쪽' },
  { id: 'center', label: '가운데' },
  { id: 'right', label: '오른쪽' },
];

export function normalizeFieldWidthPercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return 100;
  }
  return Math.min(100, Math.max(10, Math.round(num)));
}

export function normalizeFieldAlign(value) {
  if (value === 'center' || value === 'right') {
    return value;
  }
  return 'left';
}

export function normalizeFieldPlacement(value) {
  return value === TEMPLATE_FIELD_PLACEMENT_INLINE
    ? TEMPLATE_FIELD_PLACEMENT_INLINE
    : TEMPLATE_FIELD_PLACEMENT_BLOCK;
}

export function normalizeFieldInlineWidthEm(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return 12;
  }
  return Math.min(40, Math.max(4, Math.round(num)));
}

export function normalizeFieldWidthForPlacement(width, placement) {
  if (normalizeFieldPlacement(placement) === TEMPLATE_FIELD_PLACEMENT_INLINE) {
    return normalizeFieldInlineWidthEm(width);
  }
  return normalizeFieldWidthPercent(width);
}

/** @param {number | string} widthEm */
export function getTemplateFieldInlineStyle(widthEm) {
  const em = normalizeFieldInlineWidthEm(widthEm);
  return {
    display: 'inline-flex',
    width: `${em}em`,
    maxWidth: '100%',
    verticalAlign: 'baseline',
    boxSizing: 'border-box',
  };
}

/** @param {number | string} widthPercent @param {string} align */
export function getTemplateFieldLayoutStyle(widthPercent, align) {
  const width = normalizeFieldWidthPercent(widthPercent);
  const normalizedAlign = normalizeFieldAlign(align);

  if (width >= 100) {
    return {
      width: '100%',
      maxWidth: '100%',
      marginLeft: undefined,
      marginRight: undefined,
    };
  }

  const style = {
    width: `${width}%`,
    maxWidth: '100%',
    boxSizing: 'border-box',
  };

  if (normalizedAlign === 'center') {
    style.marginLeft = 'auto';
    style.marginRight = 'auto';
  } else if (normalizedAlign === 'right') {
    style.marginLeft = 'auto';
    style.marginRight = '0';
  } else {
    style.marginLeft = '0';
    style.marginRight = 'auto';
  }

  return style;
}

/** @param {import('lexical').LexicalNode | null | undefined} node */
export function $isTemplateFieldInTableCell(node) {
  if (!node) {
    return false;
  }
  return $getTableCellNodeFromLexicalNode(node) !== null;
}

function $getParagraphForSelection() {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) {
    return null;
  }

  let node = selection.anchor.getNode();
  if ($isParagraphNode(node)) {
    return node;
  }

  const parent = node.getParent();
  return $isParagraphNode(parent) ? parent : null;
}

/** 문단 안 텍스트 옆 삽입 여부 */
export function $resolveTemplateFieldPlacementOnInsert(fieldType) {
  if (!INLINE_PLACEMENT_FIELD_TYPES.has(fieldType)) {
    return TEMPLATE_FIELD_PLACEMENT_BLOCK;
  }

  const selection = $getSelection();
  if ($isRangeSelection(selection)) {
    const anchorNode = selection.anchor.getNode();
    if ($getTableCellNodeFromLexicalNode(anchorNode)) {
      return TEMPLATE_FIELD_PLACEMENT_BLOCK;
    }
  }

  const paragraph = $getParagraphForSelection();
  if (!paragraph) {
    return TEMPLATE_FIELD_PLACEMENT_BLOCK;
  }

  const text = paragraph.getTextContent();
  if (text.trim().length > 0) {
    return TEMPLATE_FIELD_PLACEMENT_INLINE;
  }

  const children = paragraph.getChildren();
  if (children.length > 1) {
    return TEMPLATE_FIELD_PLACEMENT_INLINE;
  }

  if (children.length === 1 && $isTextNode(children[0]) && children[0].getTextContent().length > 0) {
    return TEMPLATE_FIELD_PLACEMENT_INLINE;
  }

  return TEMPLATE_FIELD_PLACEMENT_BLOCK;
}

function resolveDefaultInlineWidthEm(fieldType) {
  if (fieldType === 'period') {
    return 24;
  }
  if (fieldType === 'checkbox' || fieldType === 'radio') {
    return 20;
  }
  if (fieldType === 'dropdown') {
    return 12;
  }
  return 12;
}

/** 삽입 시 배치·너비 기본값 */
export function $resolveTemplateFieldInsertLayout(fieldType) {
  const fieldPlacement = $resolveTemplateFieldPlacementOnInsert(fieldType);
  const fieldWidth =
    fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE
      ? resolveDefaultInlineWidthEm(fieldType)
      : 100;

  return {
    fieldPlacement,
    fieldWidth,
    fieldAlign: 'left',
  };
}

export function supportsTemplateFieldBodyLayout(fieldType) {
  return !NO_BODY_LAYOUT_FIELD_TYPES.has(fieldType);
}

export function applyTemplateFieldLayoutDomAttrs(
  element,
  { fieldWidth = 100, fieldAlign = 'left', fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK } = {},
) {
  if (!(element instanceof HTMLElement)) {
    return element;
  }

  const normalizedPlacement = normalizeFieldPlacement(fieldPlacement);
  element.setAttribute('data-template-field-placement', normalizedPlacement);
  element.setAttribute(
    'data-template-field-width',
    String(normalizeFieldWidthForPlacement(fieldWidth, normalizedPlacement)),
  );
  element.setAttribute('data-template-field-align', normalizeFieldAlign(fieldAlign));
  if (normalizedPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE) {
    element.classList.add('pol-template-field-host--inline');
  }
  return element;
}

export function readTemplateFieldLayoutFromElement(element) {
  if (!(element instanceof HTMLElement)) {
    return {
      fieldWidth: 100,
      fieldAlign: 'left',
      fieldPlacement: TEMPLATE_FIELD_PLACEMENT_BLOCK,
    };
  }

  const fieldPlacement = normalizeFieldPlacement(
    element.getAttribute('data-template-field-placement') || TEMPLATE_FIELD_PLACEMENT_BLOCK,
  );

  return {
    fieldWidth: normalizeFieldWidthForPlacement(
      element.getAttribute('data-template-field-width') ||
        (fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE ? 12 : 100),
      fieldPlacement,
    ),
    fieldAlign: normalizeFieldAlign(element.getAttribute('data-template-field-align') || 'left'),
    fieldPlacement,
  };
}
