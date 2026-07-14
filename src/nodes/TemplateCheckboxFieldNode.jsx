/**
 * 양식 기본항목 — 체크박스 필드 (Lexical DecoratorNode)
 */
import { DecoratorNode } from 'lexical';
import React from 'react';

import TemplateCheckboxFieldComponent from '../components/TemplateCheckboxFieldComponent';
import {
  buildTemplateCheckboxFieldExportElement,
  decodeOptionsAttr,
  readOptionsFromDataAttr,
} from '../utils/TemplateFieldCheckbox';
import {
  normalizeFieldAlign,
  normalizeFieldPlacement,
  normalizeFieldWidthForPlacement,
  readTemplateFieldLayoutFromElement,
  TEMPLATE_FIELD_PLACEMENT_BLOCK,
  TEMPLATE_FIELD_PLACEMENT_INLINE,
} from '../utils/TemplateFieldLayout';

function normalizeOptions(options) {
  if (!Array.isArray(options)) {
    return [];
  }
  return options.map((item) => String(item)).filter(Boolean);
}

function normalizeCheckedLabels(checkedLabels, options) {
  if (!Array.isArray(checkedLabels)) {
    return [];
  }
  const optionSet = new Set(options);
  return checkedLabels
    .map((item) => String(item))
    .filter((item) => optionSet.has(item));
}

function readCheckedLabelsFromElement(element) {
  const checked = [];
  element.querySelectorAll('input.pol-template-checkbox-input[type="checkbox"]').forEach((input) => {
    if (input.checked) {
      const label =
        input.value ||
        input.nextElementSibling?.textContent?.trim() ||
        '';
      if (label) {
        checked.push(label);
      }
    }
  });
  return checked;
}

function $convertTemplateCheckboxElement(domNode) {
  if (!(domNode instanceof HTMLElement)) {
    return null;
  }
  if (domNode.getAttribute('data-template-field-type') !== 'checkbox') {
    return null;
  }

  const fieldId = domNode.getAttribute('data-template-field-id') || '';
  const options =
    readOptionsFromDataAttr(domNode) ||
    Array.from(domNode.querySelectorAll('.pol-template-checkbox-label')).map((el) =>
      el.textContent?.trim(),
    ).filter(Boolean);

  if (!options.length) {
    return null;
  }

  const layout = readTemplateFieldLayoutFromElement(domNode);

  return {
    node: $createTemplateCheckboxFieldNode({
      fieldId,
      label: domNode.getAttribute('data-template-field-label') || '',
      options,
      checkedLabels: readCheckedLabelsFromElement(domNode),
      ...layout,
    }),
  };
}

export class TemplateCheckboxFieldNode extends DecoratorNode {
  __fieldId;

  __label;

  __options;

  __checkedLabels;

  __fieldWidth;

  __fieldAlign;

  __fieldPlacement;

  static getType() {
    return 'template-checkbox-field';
  }

  static clone(node) {
    return new TemplateCheckboxFieldNode(
      node.__fieldId,
      node.__label,
      node.__options,
      node.__checkedLabels,
      node.__fieldWidth,
      node.__fieldAlign,
      node.__fieldPlacement,
      node.__key,
    );
  }

  static importJSON(serializedNode) {
    return $createTemplateCheckboxFieldNode({
      fieldId: serializedNode.fieldId,
      label: serializedNode.label,
      options: serializedNode.options,
      checkedLabels: serializedNode.checkedLabels,
      fieldWidth: serializedNode.fieldWidth,
      fieldAlign: serializedNode.fieldAlign,
      fieldPlacement: serializedNode.fieldPlacement,
    }).updateFromJSON(serializedNode);
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      type: 'template-checkbox-field',
      fieldId: this.__fieldId,
      label: this.__label,
      options: this.__options,
      checkedLabels: this.__checkedLabels,
      fieldWidth: this.__fieldWidth,
      fieldAlign: this.__fieldAlign,
      fieldPlacement: this.__fieldPlacement,
      version: 2,
    };
  }

  constructor(
    fieldId,
    label,
    options,
    checkedLabels,
    fieldWidth,
    fieldAlign,
    fieldPlacement,
    key,
  ) {
    super(key);
    this.__fieldId = fieldId || '';
    this.__label = label || '';
    this.__options = normalizeOptions(options);
    this.__checkedLabels = normalizeCheckedLabels(checkedLabels, this.__options);
    this.__fieldPlacement = normalizeFieldPlacement(fieldPlacement);
    this.__fieldWidth = normalizeFieldWidthForPlacement(fieldWidth, this.__fieldPlacement);
    this.__fieldAlign = normalizeFieldAlign(fieldAlign);
  }

  createDOM() {
    const isInline = this.__fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
    const element = document.createElement(isInline ? 'span' : 'div');
    element.className = isInline
      ? 'pol-template-checkbox-field-host pol-template-field-host--inline'
      : 'pol-template-checkbox-field-host';
    return element;
  }

  updateDOM(prevNode) {
    if (!(prevNode instanceof TemplateCheckboxFieldNode)) {
      return true;
    }
    return prevNode.__fieldPlacement !== this.__fieldPlacement;
  }

  isInline() {
    return this.__fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
  }

  getTextContent() {
    return this.__options.join('');
  }

  getFieldId() {
    return this.getLatest().__fieldId;
  }

  getLabel() {
    return this.getLatest().__label;
  }

  getOptions() {
    return this.getLatest().__options;
  }

  getCheckedLabels() {
    return this.getLatest().__checkedLabels;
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

  setOptions(nextOptions) {
    const self = this.getWritable();
    self.__options = normalizeOptions(nextOptions);
    self.__checkedLabels = normalizeCheckedLabels(self.__checkedLabels, self.__options);
  }

  setOptionChecked(optionLabel, checked) {
    const self = this.getWritable();
    const next = new Set(self.__checkedLabels);
    if (checked) {
      next.add(optionLabel);
    } else {
      next.delete(optionLabel);
    }
    self.__checkedLabels = normalizeCheckedLabels(Array.from(next), self.__options);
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
      <TemplateCheckboxFieldComponent
        nodeKey={this.getKey()}
        fieldId={this.__fieldId}
        label={this.__label}
        options={this.__options}
        checkedLabels={this.__checkedLabels}
        fieldWidth={this.__fieldWidth}
        fieldAlign={this.__fieldAlign}
        fieldPlacement={this.__fieldPlacement}
      />
    );
  }

  static importDOM() {
    return {
      p: (domNode) => {
        if (!(domNode instanceof HTMLElement)) {
          return null;
        }
        if (domNode.getAttribute('data-template-field-type') !== 'checkbox') {
          return null;
        }
        return {
          conversion: $convertTemplateCheckboxElement,
          priority: 2,
        };
      },
      span: (domNode) => {
        if (!(domNode instanceof HTMLElement)) {
          return null;
        }
        if (domNode.getAttribute('data-template-field-type') !== 'checkbox') {
          return null;
        }
        return {
          conversion: $convertTemplateCheckboxElement,
          priority: 2,
        };
      },
    };
  }

  exportDOM() {
    return {
      element: buildTemplateCheckboxFieldExportElement({
        fieldId: this.__fieldId,
        label: this.__label,
        options: this.__options,
        checkedLabels: this.__checkedLabels,
        fieldWidth: this.__fieldWidth,
        fieldAlign: this.__fieldAlign,
        fieldPlacement: this.__fieldPlacement,
      }),
    };
  }
}

export function $createTemplateCheckboxFieldNode({
  fieldId = '',
  label = '',
  options = [],
  checkedLabels = [],
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK,
} = {}) {
  const normalizedPlacement = normalizeFieldPlacement(fieldPlacement);
  return new TemplateCheckboxFieldNode(
    fieldId,
    label,
    options,
    checkedLabels,
    fieldWidth ??
      (normalizedPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE ? 20 : 100),
    fieldAlign,
    normalizedPlacement,
  );
}

export function $isTemplateCheckboxFieldNode(node) {
  return node instanceof TemplateCheckboxFieldNode;
}
