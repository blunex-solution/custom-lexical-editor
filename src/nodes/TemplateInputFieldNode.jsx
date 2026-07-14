/**
 * 양식 기본항목 — 제목·텍스트·본문·드롭박스·날짜·시간·기간 (Lexical DecoratorNode)
 */
import { DecoratorNode } from 'lexical';

import TemplateInputFieldComponent from '../components/TemplateInputFieldComponent';
import {
  normalizeFieldAlign,
  normalizeFieldPlacement,
  normalizeFieldWidthForPlacement,
  TEMPLATE_FIELD_PLACEMENT_BLOCK,
  TEMPLATE_FIELD_PLACEMENT_INLINE,
} from '../utils/TemplateFieldLayout';
import {
  buildTemplateInputFieldExportElement,
  readTemplateInputFieldFromElement,
  TEMPLATE_INPUT_FIELD_TYPES,
  tryConvertLegacyTemplateInputParagraph,
} from '../utils/TemplateInputField';

function $convertTemplateInputElement(domNode) {
  if (!(domNode instanceof HTMLElement)) return null;

  let data = readTemplateInputFieldFromElement(domNode);
  if (!data) {
    const legacy = tryConvertLegacyTemplateInputParagraph(domNode);
    if (!legacy) return null;
    data = legacy;
  }

  if (!TEMPLATE_INPUT_FIELD_TYPES.has(data.fieldType)) return null;

  return {
    node: $createTemplateInputFieldNode(data),
  };
}

export class TemplateInputFieldNode extends DecoratorNode {
  __fieldId;

  __fieldType;

  __label;

  __placeholder;

  __options;

  __value;

  __valueEnd;

  __fieldWidth;

  __fieldAlign;

  __fieldPlacement;

  static getType() {
    return 'template-input-field';
  }

  static clone(node) {
    return new TemplateInputFieldNode(
      node.__fieldId,
      node.__fieldType,
      node.__label,
      node.__placeholder,
      node.__options,
      node.__value,
      node.__valueEnd,
      node.__fieldWidth,
      node.__fieldAlign,
      node.__fieldPlacement,
      node.__key,
    );
  }

  static importJSON(serializedNode) {
    return $createTemplateInputFieldNode({
      fieldId: serializedNode.fieldId,
      fieldType: serializedNode.fieldType,
      label: serializedNode.label,
      placeholder: serializedNode.placeholder,
      options: serializedNode.options,
      value: serializedNode.value,
      valueEnd: serializedNode.valueEnd,
      fieldWidth: serializedNode.fieldWidth,
      fieldAlign: serializedNode.fieldAlign,
      fieldPlacement: serializedNode.fieldPlacement,
    }).updateFromJSON(serializedNode);
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      type: 'template-input-field',
      fieldId: this.__fieldId,
      fieldType: this.__fieldType,
      label: this.__label,
      placeholder: this.__placeholder,
      options: this.__options,
      value: this.__value,
      valueEnd: this.__valueEnd,
      fieldWidth: this.__fieldWidth,
      fieldAlign: this.__fieldAlign,
      fieldPlacement: this.__fieldPlacement,
      version: 4,
    };
  }

  constructor(
    fieldId,
    fieldType,
    label,
    placeholder,
    options,
    value,
    valueEnd,
    fieldWidth,
    fieldAlign,
    fieldPlacement,
    key,
  ) {
    super(key);
    this.__fieldId = fieldId || '';
    this.__fieldType = TEMPLATE_INPUT_FIELD_TYPES.has(fieldType) ? fieldType : 'title';
    this.__label = label || '';
    this.__placeholder = placeholder || '';
    this.__options = Array.isArray(options) ? options.map(String) : [];
    this.__value = value || '';
    this.__valueEnd = valueEnd || '';
    this.__fieldPlacement = normalizeFieldPlacement(fieldPlacement);
    this.__fieldWidth = normalizeFieldWidthForPlacement(fieldWidth, this.__fieldPlacement);
    this.__fieldAlign = normalizeFieldAlign(fieldAlign);
  }

  createDOM() {
    const isInline = this.__fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
    const element = document.createElement(isInline ? 'span' : 'div');
    element.className = isInline
      ? 'pol-template-input-field-host pol-template-input-field-host--inline'
      : 'pol-template-input-field-host';
    return element;
  }

  updateDOM(prevNode) {
    if (!(prevNode instanceof TemplateInputFieldNode)) {
      return true;
    }
    return prevNode.__fieldPlacement !== this.__fieldPlacement;
  }

  isInline() {
    return this.__fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
  }

  getTextContent() {
    if (this.__fieldType === 'period') {
      return [this.__value, this.__valueEnd].filter(Boolean).join(' ~ ');
    }
    return this.__value || this.__placeholder || '';
  }

  getFieldId() {
    return this.getLatest().__fieldId;
  }

  getFieldType() {
    return this.getLatest().__fieldType;
  }

  getValue() {
    return this.getLatest().__value;
  }

  getValueEnd() {
    return this.getLatest().__valueEnd;
  }

  getLabel() {
    return this.getLatest().__label;
  }

  getPlaceholder() {
    return this.getLatest().__placeholder;
  }

  getOptions() {
    return this.getLatest().__options;
  }

  getFieldWidth() {
    return this.getLatest().__fieldWidth;
  }

  getFieldAlign() {
    return this.getLatest().__fieldAlign;
  }

  getFieldPlacement() {
    return this.getLatest().__fieldPlacement;
  }

  setLabel(label) {
    const self = this.getWritable();
    self.__label = String(label ?? '');
  }

  setPlaceholder(placeholder) {
    const self = this.getWritable();
    self.__placeholder = String(placeholder ?? '');
  }

  setOptions(nextOptions) {
    const self = this.getWritable();
    const normalized = Array.isArray(nextOptions)
      ? nextOptions.map(String).filter(Boolean)
      : [];
    self.__options = normalized;
    if (self.__fieldType === 'dropdown' && self.__value && !normalized.includes(self.__value)) {
      self.__value = '';
    }
  }

  setValue(nextValue) {
    const self = this.getWritable();
    self.__value = String(nextValue ?? '');
  }

  setValueEnd(nextValue) {
    const self = this.getWritable();
    self.__valueEnd = String(nextValue ?? '');
  }

  setFieldWidth(nextWidth) {
    const self = this.getWritable();
    self.__fieldWidth = normalizeFieldWidthForPlacement(nextWidth, self.__fieldPlacement);
  }

  setFieldAlign(nextAlign) {
    const self = this.getWritable();
    self.__fieldAlign = normalizeFieldAlign(nextAlign);
  }

  setFieldPlacement(nextPlacement) {
    const self = this.getWritable();
    const normalized = normalizeFieldPlacement(nextPlacement);
    if (self.__fieldPlacement === normalized) {
      return;
    }
    self.__fieldPlacement = normalized;
    self.__fieldWidth =
      normalized === TEMPLATE_FIELD_PLACEMENT_INLINE ? 12 : 100;
  }

  decorate() {
    return (
      <TemplateInputFieldComponent
        nodeKey={this.getKey()}
        fieldId={this.__fieldId}
        fieldType={this.__fieldType}
        label={this.__label}
        placeholder={this.__placeholder}
        options={this.__options}
        value={this.__value}
        valueEnd={this.__valueEnd}
        fieldWidth={this.__fieldWidth}
        fieldAlign={this.__fieldAlign}
        fieldPlacement={this.__fieldPlacement}
      />
    );
  }

  static importDOM() {
    const conversion = (domNode) => {
      if (!(domNode instanceof HTMLElement)) return null;
      const isHost = domNode.classList.contains('pol-template-input-field-host');
      const isLegacy =
        domNode.tagName === 'P' &&
        TEMPLATE_INPUT_FIELD_TYPES.has(domNode.getAttribute('data-template-field-type') || '');
      if (!isHost && !isLegacy) return null;
      return {
        conversion: $convertTemplateInputElement,
        priority: 2,
      };
    };

    return {
      div: conversion,
      span: conversion,
      p: conversion,
    };
  }

  exportDOM() {
    return {
      element: buildTemplateInputFieldExportElement({
        fieldId: this.__fieldId,
        fieldType: this.__fieldType,
        label: this.__label,
        placeholder: this.__placeholder,
        options: this.__options,
        value: this.__value,
        valueEnd: this.__valueEnd,
        fieldWidth: this.__fieldWidth,
        fieldAlign: this.__fieldAlign,
        fieldPlacement: this.__fieldPlacement,
      }),
    };
  }
}

export function $createTemplateInputFieldNode({
  fieldId = '',
  fieldType = 'title',
  label = '',
  placeholder = '',
  options = [],
  value = '',
  valueEnd = '',
  fieldWidth,
  fieldAlign = 'left',
  fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK,
} = {}) {
  const normalizedPlacement = normalizeFieldPlacement(fieldPlacement);
  const resolvedWidth =
    fieldWidth ??
    (normalizedPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE ? 12 : 100);

  return new TemplateInputFieldNode(
    fieldId,
    fieldType,
    label,
    placeholder,
    options,
    value,
    valueEnd,
    resolvedWidth,
    fieldAlign,
    normalizedPlacement,
  );
}

export function $isTemplateInputFieldNode(node) {
  return node instanceof TemplateInputFieldNode;
}
