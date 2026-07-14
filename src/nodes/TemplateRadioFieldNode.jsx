/**
 * 양식 기본항목 — 단일선택(라디오) 필드 (Lexical DecoratorNode)
 */
import { DecoratorNode } from 'lexical';

import TemplateRadioFieldComponent from '../components/TemplateRadioFieldComponent';
import {
  buildTemplateRadioFieldExportElement,
  readOptionsFromDataAttr,
} from '../utils/TemplateFieldRadio';
import {
  normalizeFieldAlign,
  normalizeFieldPlacement,
  normalizeFieldWidthForPlacement,
  readTemplateFieldLayoutFromElement,
  TEMPLATE_FIELD_PLACEMENT_BLOCK,
  TEMPLATE_FIELD_PLACEMENT_INLINE,
} from '../utils/TemplateFieldLayout';

function normalizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options.map(String).filter(Boolean);
}

function readSelectedFromElement(element) {
  const checked = element.querySelector(
    'input.pol-template-radio-input[type="radio"]:checked',
  );
  if (checked instanceof HTMLInputElement) {
    return checked.value || checked.nextElementSibling?.textContent?.trim() || '';
  }
  return element.getAttribute('data-template-field-value') || '';
}

function $convertTemplateRadioElement(domNode) {
  if (!(domNode instanceof HTMLElement)) return null;
  if (domNode.getAttribute('data-template-field-type') !== 'radio') return null;

  const options =
    readOptionsFromDataAttr(domNode) ||
    Array.from(domNode.querySelectorAll('.pol-template-radio-label'))
      .map((el) => el.textContent?.trim())
      .filter(Boolean);

  if (!options.length) return null;

  const layout = readTemplateFieldLayoutFromElement(domNode);

  return {
    node: $createTemplateRadioFieldNode({
      fieldId: domNode.getAttribute('data-template-field-id') || '',
      label: domNode.getAttribute('data-template-field-label') || '',
      options,
      selectedValue: readSelectedFromElement(domNode),
      ...layout,
    }),
  };
}

export class TemplateRadioFieldNode extends DecoratorNode {
  __fieldId;

  __label;

  __options;

  __selectedValue;

  __fieldWidth;

  __fieldAlign;

  __fieldPlacement;

  static getType() {
    return 'template-radio-field';
  }

  static clone(node) {
    return new TemplateRadioFieldNode(
      node.__fieldId,
      node.__label,
      node.__options,
      node.__selectedValue,
      node.__fieldWidth,
      node.__fieldAlign,
      node.__fieldPlacement,
      node.__key,
    );
  }

  static importJSON(serializedNode) {
    return $createTemplateRadioFieldNode({
      fieldId: serializedNode.fieldId,
      label: serializedNode.label,
      options: serializedNode.options,
      selectedValue: serializedNode.selectedValue,
      fieldWidth: serializedNode.fieldWidth,
      fieldAlign: serializedNode.fieldAlign,
      fieldPlacement: serializedNode.fieldPlacement,
    }).updateFromJSON(serializedNode);
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      type: 'template-radio-field',
      fieldId: this.__fieldId,
      label: this.__label,
      options: this.__options,
      selectedValue: this.__selectedValue,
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
    selectedValue,
    fieldWidth,
    fieldAlign,
    fieldPlacement,
    key,
  ) {
    super(key);
    this.__fieldId = fieldId || '';
    this.__label = label || '';
    this.__options = normalizeOptions(options);
    this.__selectedValue = selectedValue || '';
    this.__fieldPlacement = normalizeFieldPlacement(fieldPlacement);
    this.__fieldWidth = normalizeFieldWidthForPlacement(fieldWidth, this.__fieldPlacement);
    this.__fieldAlign = normalizeFieldAlign(fieldAlign);
  }

  createDOM() {
    const isInline = this.__fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
    const element = document.createElement(isInline ? 'span' : 'div');
    element.className = isInline
      ? 'pol-template-radio-field-host pol-template-field-host--inline'
      : 'pol-template-radio-field-host';
    return element;
  }

  updateDOM(prevNode) {
    if (!(prevNode instanceof TemplateRadioFieldNode)) {
      return true;
    }
    return prevNode.__fieldPlacement !== this.__fieldPlacement;
  }

  isInline() {
    return this.__fieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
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
    const normalized = normalizeOptions(nextOptions);
    self.__options = normalized;
    if (self.__selectedValue && !normalized.includes(self.__selectedValue)) {
      self.__selectedValue = '';
    }
  }

  getSelectedValue() {
    return this.getLatest().__selectedValue;
  }

  setSelectedValue(value) {
    const self = this.getWritable();
    const next = String(value ?? '');
    if (self.__options.includes(next) || next === '') {
      self.__selectedValue = next;
    }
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
      <TemplateRadioFieldComponent
        nodeKey={this.getKey()}
        fieldId={this.__fieldId}
        label={this.__label}
        options={this.__options}
        selectedValue={this.__selectedValue}
        fieldWidth={this.__fieldWidth}
        fieldAlign={this.__fieldAlign}
        fieldPlacement={this.__fieldPlacement}
      />
    );
  }

  static importDOM() {
    return {
      div: (domNode) => {
        if (!(domNode instanceof HTMLElement)) return null;
        if (
          domNode.getAttribute('data-template-field-type') !== 'radio' &&
          !domNode.classList.contains('pol-template-radio-field-host')
        ) {
          return null;
        }
        return {
          conversion: $convertTemplateRadioElement,
          priority: 2,
        };
      },
      span: (domNode) => {
        if (!(domNode instanceof HTMLElement)) return null;
        if (domNode.getAttribute('data-template-field-type') !== 'radio') {
          return null;
        }
        return {
          conversion: $convertTemplateRadioElement,
          priority: 2,
        };
      },
    };
  }

  exportDOM() {
    return {
      element: buildTemplateRadioFieldExportElement({
        fieldId: this.__fieldId,
        label: this.__label,
        options: this.__options,
        selectedValue: this.__selectedValue,
        fieldWidth: this.__fieldWidth,
        fieldAlign: this.__fieldAlign,
        fieldPlacement: this.__fieldPlacement,
      }),
    };
  }
}

export function $createTemplateRadioFieldNode({
  fieldId = '',
  label = '',
  options = [],
  selectedValue = '',
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK,
} = {}) {
  const normalizedPlacement = normalizeFieldPlacement(fieldPlacement);
  return new TemplateRadioFieldNode(
    fieldId,
    label,
    options,
    selectedValue,
    fieldWidth ??
      (normalizedPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE ? 20 : 100),
    fieldAlign,
    normalizedPlacement,
  );
}

export function $isTemplateRadioFieldNode(node) {
  return node instanceof TemplateRadioFieldNode;
}
