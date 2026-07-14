/**
 * 양식 자동항목 — 기안자·기안부서·기안일·문서번호 (Lexical DecoratorNode)
 */
import { DecoratorNode } from 'lexical';

import TemplateAutoFieldComponent from '../components/TemplateAutoFieldComponent';
import {
  buildTemplateAutoFieldExportElement,
  isTemplateAutoFieldType,
  readTemplateAutoFieldFromElement,
  resolveAutoFieldDesignHint,
} from '../utils/TemplateAutoField';
import {
  normalizeFieldAlign,
  normalizeFieldPlacement,
  normalizeFieldWidthForPlacement,
  TEMPLATE_FIELD_PLACEMENT_BLOCK,
  TEMPLATE_FIELD_PLACEMENT_INLINE,
} from '../utils/TemplateFieldLayout';

function $convertTemplateAutoElement(domNode) {
  if (!(domNode instanceof HTMLElement)) return null;

  const data = readTemplateAutoFieldFromElement(domNode);
  if (!data) return null;

  return {
    node: $createTemplateAutoFieldNode(data),
  };
}

export class TemplateAutoFieldNode extends DecoratorNode {
  __fieldId;

  __autoType;

  __value;

  __fieldWidth;

  __fieldAlign;

  __fieldPlacement;

  static getType() {
    return 'template-auto-field';
  }

  static clone(node) {
    return new TemplateAutoFieldNode(
      node.__fieldId,
      node.__autoType,
      node.__value,
      node.__fieldWidth,
      node.__fieldAlign,
      node.__fieldPlacement,
      node.__key,
    );
  }

  static importJSON(serializedNode) {
    return $createTemplateAutoFieldNode({
      fieldId: serializedNode.fieldId,
      autoType: serializedNode.autoType,
      value: serializedNode.value,
      fieldWidth: serializedNode.fieldWidth,
      fieldAlign: serializedNode.fieldAlign,
      fieldPlacement: serializedNode.fieldPlacement,
    }).updateFromJSON(serializedNode);
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      type: 'template-auto-field',
      fieldId: this.__fieldId,
      autoType: this.__autoType,
      value: this.__value,
      fieldWidth: this.__fieldWidth,
      fieldAlign: this.__fieldAlign,
      fieldPlacement: this.__fieldPlacement,
      version: 2,
    };
  }

  constructor(fieldId, autoType, value, fieldWidth, fieldAlign, fieldPlacement, key) {
    super(key);
    this.__fieldId = fieldId || '';
    this.__autoType = isTemplateAutoFieldType(autoType) ? autoType : 'auto-drafter';
    this.__value = value || '';
    this.__fieldPlacement = normalizeFieldPlacement(fieldPlacement);
    this.__fieldWidth = normalizeFieldWidthForPlacement(fieldWidth, this.__fieldPlacement);
    this.__fieldAlign = normalizeFieldAlign(fieldAlign);
  }

  createDOM() {
    const isInline = this.__fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
    const element = document.createElement(isInline ? 'span' : 'div');
    element.className = isInline
      ? 'pol-template-auto-field-host pol-template-field-host--inline'
      : 'pol-template-auto-field-host';
    return element;
  }

  updateDOM(prevNode) {
    if (!(prevNode instanceof TemplateAutoFieldNode)) {
      return true;
    }
    return prevNode.__fieldPlacement !== this.__fieldPlacement;
  }

  isInline() {
    return this.__fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
  }

  getTextContent() {
    return this.__value || resolveAutoFieldDesignHint(this.__autoType);
  }

  getFieldId() {
    return this.getLatest().__fieldId;
  }

  getAutoType() {
    return this.getLatest().__autoType;
  }

  getValue() {
    return this.getLatest().__value;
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

  setValue(nextValue) {
    const self = this.getWritable();
    self.__value = String(nextValue ?? '');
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
      normalized === TEMPLATE_FIELD_PLACEMENT_INLINE
        ? normalizeFieldWidthForPlacement(self.__fieldWidth, TEMPLATE_FIELD_PLACEMENT_INLINE)
        : normalizeFieldWidthForPlacement(100, TEMPLATE_FIELD_PLACEMENT_BLOCK);
  }

  decorate() {
    return (
      <TemplateAutoFieldComponent
        nodeKey={this.getKey()}
        fieldId={this.__fieldId}
        autoType={this.__autoType}
        value={this.__value}
        fieldWidth={this.__fieldWidth}
        fieldAlign={this.__fieldAlign}
        fieldPlacement={this.__fieldPlacement}
      />
    );
  }

  static importDOM() {
    const conversion = (domNode) => {
      if (!(domNode instanceof HTMLElement)) return null;
      const isHost = domNode.classList.contains('pol-template-auto-field-host');
      const isExported = isTemplateAutoFieldType(
        domNode.getAttribute('data-template-auto-type') ||
          domNode.getAttribute('data-template-field-type') ||
          '',
      );
      if (!isHost && !isExported) return null;
      return {
        conversion: $convertTemplateAutoElement,
        priority: 2,
      };
    };

    return {
      div: conversion,
      span: conversion,
    };
  }

  exportDOM() {
    return {
      element: buildTemplateAutoFieldExportElement({
        fieldId: this.__fieldId,
        autoType: this.__autoType,
        value: this.__value,
        fieldWidth: this.__fieldWidth,
        fieldAlign: this.__fieldAlign,
        fieldPlacement: this.__fieldPlacement,
      }),
    };
  }
}

export function $createTemplateAutoFieldNode({
  fieldId = '',
  autoType = 'auto-drafter',
  value = '',
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK,
} = {}) {
  const normalizedPlacement = normalizeFieldPlacement(fieldPlacement);
  return new TemplateAutoFieldNode(
    fieldId,
    autoType,
    value,
    fieldWidth ??
      (normalizedPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE ? 12 : 100),
    fieldAlign,
    normalizedPlacement,
  );
}

export function $isTemplateAutoFieldNode(node) {
  return node instanceof TemplateAutoFieldNode;
}
