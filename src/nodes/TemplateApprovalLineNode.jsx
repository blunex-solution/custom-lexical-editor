/**
 * 양식 기본항목 — 결재선 필드 (Lexical DecoratorNode)
 */
import { DecoratorNode } from 'lexical';

import TemplateApprovalLineComponent from '../components/TemplateApprovalLineComponent';
import {
  GetDefaultColumnPresetForLayout,
  GetDefaultExtraRowsForLayout,
  NormalizeColumnPreset,
  NormalizeExtraRows,
  NormalizeLayoutVariant,
} from '../utils/TemplateApprovalLineConfig';
import {
  DEFAULT_APPROVAL_LINE_BOX_NAME,
  DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
  NormalizeMaxApprovers,
  buildTemplateApprovalLineExportElement,
  readTemplateApprovalLineFromElement,
} from '../utils/TemplateApprovalLine';
import {
  NormalizeApprovalLineSizes,
  NormalizeApproverColWidths,
} from '../utils/TemplateApprovalLineSizes';
import {
  normalizeEmbeddedFields,
  parseEmbeddedFieldsAttr,
  serializeEmbeddedFieldsAttr,
} from '../utils/ApprovalLineEmbeddedField';

function $convertTemplateApprovalLineElement(domNode) {
  if (!(domNode instanceof HTMLTableElement)) {
    return null;
  }

  const data = readTemplateApprovalLineFromElement(domNode);
  if (!data) {
    return null;
  }

  return {
    node: $createTemplateApprovalLineNode(data),
  };
}

function initApprovalLineSizes(raw, maxApprovers) {
  return NormalizeApprovalLineSizes(raw, maxApprovers);
}

function initLayoutFields(layoutVariant, columnPreset, extraRows, maxApprovers) {
  const layout = NormalizeLayoutVariant(layoutVariant);
  return {
    layoutVariant: layout,
    columnPreset: NormalizeColumnPreset(columnPreset, layout, maxApprovers),
    extraRows: NormalizeExtraRows(extraRows, layout),
  };
}

export class TemplateApprovalLineNode extends DecoratorNode {
  __fieldId;

  __boxName;

  __layoutVariant;

  __maxApprovers;

  __columnPreset;

  __extraRows;

  __labelWidth;

  __approverColWidths;

  __headerHeight;

  __signHeight;

  __extraRowHeight;

  __embeddedFields;

  static getType() {
    return 'template-approval-line';
  }

  static clone(node) {
    return new TemplateApprovalLineNode(
      node.__fieldId,
      node.__boxName,
      node.__layoutVariant,
      node.__maxApprovers,
      [...node.__columnPreset],
      node.__extraRows.map((row) => ({ ...row })),
      {
        labelWidth: node.__labelWidth,
        approverColWidths: [...node.__approverColWidths],
        headerHeight: node.__headerHeight,
        signHeight: node.__signHeight,
        extraRowHeight: node.__extraRowHeight,
        embeddedFields: node.__embeddedFields.map((row) => ({ ...row })),
      },
      node.__key,
    );
  }

  static importJSON(serializedNode) {
    return $createTemplateApprovalLineNode({
      fieldId: serializedNode.fieldId,
      boxName: serializedNode.boxName,
      layoutVariant: serializedNode.layoutVariant,
      maxApprovers: serializedNode.maxApprovers,
      columnPreset: serializedNode.columnPreset,
      extraRows: serializedNode.extraRows,
      embeddedFields: serializedNode.embeddedFields,
      labelWidth: serializedNode.labelWidth,
      approverColWidths: serializedNode.approverColWidths,
      headerHeight: serializedNode.headerHeight,
      signHeight: serializedNode.signHeight,
      extraRowHeight: serializedNode.extraRowHeight,
    }).updateFromJSON(serializedNode);
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      type: 'template-approval-line',
      fieldId: this.__fieldId,
      boxName: this.__boxName,
      layoutVariant: this.__layoutVariant,
      maxApprovers: this.__maxApprovers,
      columnPreset: [...this.__columnPreset],
      extraRows: this.__extraRows.map((row) => ({ ...row })),
      embeddedFields: this.__embeddedFields.map((row) => ({ ...row })),
      labelWidth: this.__labelWidth,
      approverColWidths: [...this.__approverColWidths],
      headerHeight: this.__headerHeight,
      signHeight: this.__signHeight,
      extraRowHeight: this.__extraRowHeight,
      version: 2,
    };
  }

  constructor(
    fieldId,
    boxName,
    layoutVariant,
    maxApprovers,
    columnPreset,
    extraRows,
    sizes,
    key,
  ) {
    super(key);
    this.__fieldId = fieldId || '';
    this.__boxName = boxName || DEFAULT_APPROVAL_LINE_BOX_NAME;
    this.__maxApprovers = NormalizeMaxApprovers(
      maxApprovers ?? DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
    );
    const layoutFields = initLayoutFields(
      layoutVariant,
      columnPreset,
      extraRows,
      this.__maxApprovers,
    );
    this.__layoutVariant = layoutFields.layoutVariant;
    this.__columnPreset = layoutFields.columnPreset;
    this.__extraRows = layoutFields.extraRows;
    const normalized = initApprovalLineSizes(sizes, this.__maxApprovers);
    this.__labelWidth = normalized.labelWidth;
    this.__approverColWidths = normalized.approverColWidths;
    this.__headerHeight = normalized.headerHeight;
    this.__signHeight = normalized.signHeight;
    this.__extraRowHeight = normalized.extraRowHeight;
    this.__embeddedFields = normalizeEmbeddedFields(sizes?.embeddedFields);
  }

  createDOM() {
    const element = document.createElement('div');
    element.className = 'pol-template-approval-line-field-host';
    return element;
  }

  updateDOM() {
    return false;
  }

  isInline() {
    return false;
  }

  getTextContent() {
    return this.__boxName;
  }

  getFieldId() {
    return this.getLatest().__fieldId;
  }

  getBoxName() {
    return this.getLatest().__boxName;
  }

  getLayoutVariant() {
    return this.getLatest().__layoutVariant;
  }

  getMaxApprovers() {
    return this.getLatest().__maxApprovers;
  }

  getColumnPreset() {
    return [...this.getLatest().__columnPreset];
  }

  getExtraRows() {
    return this.getLatest().__extraRows.map((row) => ({ ...row }));
  }

  getLabelWidth() {
    return this.getLatest().__labelWidth;
  }

  getApproverColWidths() {
    return [...this.getLatest().__approverColWidths];
  }

  getHeaderHeight() {
    return this.getLatest().__headerHeight;
  }

  getSignHeight() {
    return this.getLatest().__signHeight;
  }

  getExtraRowHeight() {
    return this.getLatest().__extraRowHeight;
  }

  getEmbeddedFields() {
    return this.getLatest().__embeddedFields.map((row) => ({ ...row }));
  }

  getEmbeddedFieldAtSlot(slot) {
    return this.getLatest().__embeddedFields.find((row) => row.slot === slot) || null;
  }

  setEmbeddedField(embeddedField) {
    const normalized = normalizeEmbeddedFields([embeddedField])[0];
    if (!normalized) {
      return;
    }
    const self = this.getWritable();
    self.__embeddedFields = [
      ...self.__embeddedFields.filter((row) => row.slot !== normalized.slot),
      normalized,
    ];
  }

  setBoxName(boxName) {
    const self = this.getWritable();
    self.__boxName = String(boxName ?? '').trim() || DEFAULT_APPROVAL_LINE_BOX_NAME;
  }

  setLayoutVariant(layoutVariant) {
    const self = this.getWritable();
    const nextLayout = NormalizeLayoutVariant(layoutVariant);
    if (self.__layoutVariant === nextLayout) {
      return;
    }
    self.__layoutVariant = nextLayout;
    self.__columnPreset = GetDefaultColumnPresetForLayout(nextLayout).slice(
      0,
      self.__maxApprovers,
    );
    self.__extraRows = GetDefaultExtraRowsForLayout(nextLayout);
  }

  setMaxApprovers(maxApprovers) {
    const self = this.getWritable();
    const nextCount = NormalizeMaxApprovers(maxApprovers);
    self.__maxApprovers = nextCount;
    self.__approverColWidths = NormalizeApproverColWidths(
      self.__approverColWidths,
      nextCount,
    );
    self.__columnPreset = NormalizeColumnPreset(
      self.__columnPreset,
      self.__layoutVariant,
      nextCount,
    );
  }

  setColumnPreset(columnPreset) {
    const self = this.getWritable();
    self.__columnPreset = NormalizeColumnPreset(
      columnPreset,
      self.__layoutVariant,
      self.__maxApprovers,
    );
  }

  setExtraRows(extraRows) {
    const self = this.getWritable();
    self.__extraRows = NormalizeExtraRows(extraRows, self.__layoutVariant);
  }

  setLabelWidth(labelWidth) {
    const parsed = parseInt(String(labelWidth ?? ''), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    const self = this.getWritable();
    self.__labelWidth = parsed;
  }

  setApproverColWidth(index, width) {
    const parsed = parseInt(String(width ?? ''), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    const self = this.getWritable();
    const next = [...self.__approverColWidths];
    if (index < 0 || index >= next.length) {
      return;
    }
    next[index] = parsed;
    self.__approverColWidths = next;
  }

  setHeaderHeight(headerHeight) {
    const parsed = parseInt(String(headerHeight ?? ''), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    const self = this.getWritable();
    self.__headerHeight = parsed;
  }

  setSignHeight(signHeight) {
    const parsed = parseInt(String(signHeight ?? ''), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    const self = this.getWritable();
    self.__signHeight = parsed;
  }

  setExtraRowHeight(extraRowHeight) {
    const parsed = parseInt(String(extraRowHeight ?? ''), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }
    const self = this.getWritable();
    self.__extraRowHeight = parsed;
  }

  setApprovalLineSizes({
    labelWidth,
    approverColWidths,
    headerHeight,
    signHeight,
    extraRowHeight,
  } = {}) {
    const self = this.getWritable();
    const normalized = NormalizeApprovalLineSizes(
      {
        labelWidth: labelWidth ?? self.__labelWidth,
        approverColWidths: approverColWidths ?? self.__approverColWidths,
        headerHeight: headerHeight ?? self.__headerHeight,
        signHeight: signHeight ?? self.__signHeight,
        extraRowHeight: extraRowHeight ?? self.__extraRowHeight,
      },
      self.__maxApprovers,
    );
    self.__labelWidth = normalized.labelWidth;
    self.__approverColWidths = normalized.approverColWidths;
    self.__headerHeight = normalized.headerHeight;
    self.__signHeight = normalized.signHeight;
    self.__extraRowHeight = normalized.extraRowHeight;
  }

  decorate() {
    return (
      <TemplateApprovalLineComponent
        nodeKey={this.getKey()}
        fieldId={this.__fieldId}
        boxName={this.__boxName}
        layoutVariant={this.__layoutVariant}
        maxApprovers={this.__maxApprovers}
        columnPreset={this.__columnPreset}
        extraRows={this.__extraRows}
        embeddedFields={this.__embeddedFields}
        labelWidth={this.__labelWidth}
        approverColWidths={this.__approverColWidths}
        headerHeight={this.__headerHeight}
        signHeight={this.__signHeight}
        extraRowHeight={this.__extraRowHeight}
      />
    );
  }

  static importDOM() {
    return {
      table: (domNode) => {
        if (!(domNode instanceof HTMLTableElement)) {
          return null;
        }
        if (domNode.getAttribute('data-template-field-type') !== 'approvalLine') {
          return null;
        }
        return {
          conversion: $convertTemplateApprovalLineElement,
          priority: 4,
        };
      },
    };
  }

  exportDOM() {
    return {
      element: buildTemplateApprovalLineExportElement({
        fieldId: this.__fieldId,
        boxName: this.__boxName,
        layoutVariant: this.__layoutVariant,
        maxApprovers: this.__maxApprovers,
        columnPreset: this.__columnPreset,
        extraRows: this.__extraRows,
        embeddedFields: this.__embeddedFields,
        labelWidth: this.__labelWidth,
        approverColWidths: this.__approverColWidths,
        headerHeight: this.__headerHeight,
        signHeight: this.__signHeight,
        extraRowHeight: this.__extraRowHeight,
      }),
    };
  }
}

export function $createTemplateApprovalLineNode({
  fieldId = '',
  boxName = DEFAULT_APPROVAL_LINE_BOX_NAME,
  layoutVariant,
  maxApprovers = DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
  columnPreset,
  extraRows,
  embeddedFields,
  labelWidth,
  approverColWidths,
  headerHeight,
  signHeight,
  extraRowHeight,
} = {}) {
  return new TemplateApprovalLineNode(
    fieldId,
    boxName,
    layoutVariant,
    maxApprovers,
    columnPreset,
    extraRows,
    { labelWidth, approverColWidths, headerHeight, signHeight, extraRowHeight, embeddedFields },
  );
}

export function $isTemplateApprovalLineNode(node) {
  return node instanceof TemplateApprovalLineNode;
}
