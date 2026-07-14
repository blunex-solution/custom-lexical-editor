/** 양식 기본항목 — 결재선 필드 HTML·메타 */

import {
  APPROVAL_LINE_LAYOUT_CLASSIC,
  NormalizeColumnPreset,
  NormalizeExtraRows,
  NormalizeLayoutVariant,
  ParseJsonArrayAttr,
  SerializeJsonArrayAttr,
} from './TemplateApprovalLineConfig';
import {
  normalizeEmbeddedFields,
  parseEmbeddedFieldsAttr,
  serializeEmbeddedFieldsAttr,
} from './ApprovalLineEmbeddedField';
import {
  ApplyApprovalLineSizesToTable,
  NormalizeApprovalLineSizes,
  NormalizeMaxApprovers,
  ReadApprovalLineSizesFromTable,
  APPROVAL_LINE_MAX_APPROVERS,
  APPROVAL_LINE_MIN_APPROVERS,
  DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
} from './TemplateApprovalLineSizes';

export {
  APPROVAL_LINE_MAX_APPROVERS,
  APPROVAL_LINE_MIN_APPROVERS,
  DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
  NormalizeMaxApprovers,
};

const CELL_BORDER = 'border:1px solid #bbb;padding:4px 6px;text-align:center;vertical-align:middle;font-size:11px;';
const LABEL_CELL = `${CELL_BORDER}background:#f2f2f2;font-weight:600;writing-mode:vertical-rl;text-orientation:mixed;width:28px;min-width:28px;letter-spacing:0.05em;`;
const ROW_LABEL_CELL = `${CELL_BORDER}background:#f2f2f2;font-weight:600;width:10%;`;
const HEADER_CELL = `${CELL_BORDER}background:#f8fafc;height:22px;padding:1px 3px;line-height:1.15;`;
const SIGN_CELL = `${CELL_BORDER}height:48px;background:#fff;`;
const EXTRA_CELL = `${CELL_BORDER}height:32px;background:#fff;`;

export const DEFAULT_APPROVAL_LINE_BOX_NAME = '결재';

function appendClassicBody(tbody, { boxName, count, sizes }) {
  const headerRow = document.createElement('tr');
  const labelCell = document.createElement('td');
  labelCell.className = 'pol-template-approval-line-box-name';
  labelCell.setAttribute('rowspan', '2');
  labelCell.setAttribute('style', `${LABEL_CELL}width:${sizes.labelWidth}px;min-width:${sizes.labelWidth}px;`);
  labelCell.textContent = boxName;
  headerRow.appendChild(labelCell);

  for (let index = 0; index < count; index += 1) {
    const headerCell = document.createElement('td');
    headerCell.className = 'pol-template-approval-line-header';
    headerCell.setAttribute('style', `${HEADER_CELL}height:${sizes.headerHeight}px;`);
    headerCell.innerHTML = '&nbsp;';
    headerRow.appendChild(headerCell);
  }
  tbody.appendChild(headerRow);

  const signRow = document.createElement('tr');
  for (let index = 0; index < count; index += 1) {
    const signCell = document.createElement('td');
    signCell.className = 'pol-template-approval-line-sign';
    signCell.setAttribute('style', `${SIGN_CELL}height:${sizes.signHeight}px;`);
    signCell.innerHTML = '&nbsp;';
    signRow.appendChild(signCell);
  }
  tbody.appendChild(signRow);
}

function appendRoleGridBody(tbody, { boxName, count, sizes, columnPreset, extraRows }) {
  const headerRow = document.createElement('tr');
  const labelCell = document.createElement('td');
  labelCell.className = 'pol-template-approval-line-box-name';
  labelCell.setAttribute('rowspan', '2');
  labelCell.setAttribute('style', `${LABEL_CELL}width:${sizes.labelWidth}px;min-width:${sizes.labelWidth}px;`);
  labelCell.textContent = boxName;
  headerRow.appendChild(labelCell);

  for (let index = 0; index < count; index += 1) {
    const headerCell = document.createElement('td');
    headerCell.className = 'pol-template-approval-line-header';
    headerCell.setAttribute('style', `${HEADER_CELL}height:${sizes.headerHeight}px;`);
    headerCell.textContent = columnPreset[index] || '\u00A0';
    headerRow.appendChild(headerCell);
  }
  tbody.appendChild(headerRow);

  const signRow = document.createElement('tr');
  for (let index = 0; index < count; index += 1) {
    const signCell = document.createElement('td');
    signCell.className = 'pol-template-approval-line-sign';
    signCell.setAttribute('style', `${SIGN_CELL}height:${sizes.signHeight}px;`);
    signCell.innerHTML = '&nbsp;';
    signRow.appendChild(signCell);
  }
  tbody.appendChild(signRow);

  extraRows.forEach((row) => {
    const extraTr = document.createElement('tr');
    extraTr.className = 'pol-template-approval-line-extra-row';
    const rowLabel = document.createElement('td');
    rowLabel.className = 'pol-template-approval-line-row-label';
    rowLabel.setAttribute('style', ROW_LABEL_CELL);
    rowLabel.textContent = row.label;
    extraTr.appendChild(rowLabel);

    const segmentCount = Math.max(1, row.segments || 1);
    const base = Math.floor(count / segmentCount);
    let remainder = count % segmentCount;
    for (let index = 0; index < segmentCount; index += 1) {
      const colspan = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) {
        remainder -= 1;
      }
      const cell = document.createElement('td');
      cell.className = 'pol-template-approval-line-extra-cell';
      cell.setAttribute('colspan', String(Math.max(1, colspan)));
      cell.setAttribute('style', `${EXTRA_CELL.replace('height:32px', `height:${sizes.extraRowHeight}px`)}`);
      cell.setAttribute('data-approval-line-extra-key', row.key);
      cell.innerHTML = '&nbsp;';
      extraTr.appendChild(cell);
    }
    tbody.appendChild(extraTr);
  });
}

function appendMatrixBody(tbody, { boxName, count, sizes, columnPreset, extraRows }) {
  const headerRow = document.createElement('tr');
  const cornerCell = document.createElement('td');
  cornerCell.className = 'pol-template-approval-line-row-label';
  cornerCell.setAttribute('style', ROW_LABEL_CELL);
  cornerCell.textContent = boxName;
  headerRow.appendChild(cornerCell);

  for (let index = 0; index < count; index += 1) {
    const headerCell = document.createElement('td');
    headerCell.className = 'pol-template-approval-line-header';
    headerCell.setAttribute('style', `${HEADER_CELL}height:${sizes.headerHeight}px;`);
    headerCell.textContent = columnPreset[index] || '\u00A0';
    headerRow.appendChild(headerCell);
  }
  tbody.appendChild(headerRow);

  extraRows.forEach((row) => {
    const extraTr = document.createElement('tr');
    extraTr.className = 'pol-template-approval-line-extra-row';
    const rowLabel = document.createElement('td');
    rowLabel.className = 'pol-template-approval-line-row-label';
    rowLabel.setAttribute('style', ROW_LABEL_CELL);
    rowLabel.textContent = row.label;
    extraTr.appendChild(rowLabel);

    const segmentCount = row.perColumn ? count : Math.max(1, row.segments || 1);
    const base = Math.floor(count / segmentCount);
    let remainder = count % segmentCount;

    for (let index = 0; index < segmentCount; index += 1) {
      const colspan = Math.max(1, base + (remainder > 0 ? 1 : 0));
      if (remainder > 0) {
        remainder -= 1;
      }
      const cell = document.createElement('td');
      cell.className = 'pol-template-approval-line-extra-cell';
      if (colspan > 1) {
        cell.setAttribute('colspan', String(colspan));
      }
      cell.setAttribute('style', `${EXTRA_CELL.replace('height:32px', `height:${sizes.extraRowHeight}px`)}`);
      cell.setAttribute('data-approval-line-extra-key', row.key);
      cell.setAttribute('data-approval-line-extra-index', String(index));
      cell.innerHTML = '&nbsp;';
      extraTr.appendChild(cell);
    }
    tbody.appendChild(extraTr);
  });
}

export function buildTemplateApprovalLineExportElement({
  fieldId = '',
  boxName = DEFAULT_APPROVAL_LINE_BOX_NAME,
  layoutVariant = 'classic',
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
  const layout = NormalizeLayoutVariant(layoutVariant);
  const count = NormalizeMaxApprovers(maxApprovers);
  const normalizedPreset = NormalizeColumnPreset(columnPreset, layout, count);
  const normalizedExtraRows = NormalizeExtraRows(extraRows, layout);
  const normalizedEmbeddedFields = normalizeEmbeddedFields(embeddedFields);
  const sizes = NormalizeApprovalLineSizes(
    {
      labelWidth,
      approverColWidths,
      headerHeight,
      signHeight,
      extraRowHeight,
    },
    count,
  );

  const displayCount =
    layout === 'classic'
      ? count
      : Math.min(count, Math.max(normalizedPreset.length, 1));

  const root = document.createElement('table');
  root.className = 'pol-template-approval-line-table pol-template-approval-line-field-host';
  root.setAttribute('data-template-field-id', fieldId);
  root.setAttribute('data-template-field-type', 'approvalLine');
  root.setAttribute('data-template-box-name', boxName);
  root.setAttribute('data-template-layout-variant', layout);
  root.setAttribute('data-template-max-approvers', String(count));
  const presetJson = SerializeJsonArrayAttr(normalizedPreset);
  const extraJson = SerializeJsonArrayAttr(normalizedExtraRows);
  if (presetJson) {
    root.setAttribute('data-template-column-preset', presetJson);
  }
  if (extraJson) {
    root.setAttribute('data-template-extra-rows', extraJson);
  }
  const embeddedJson = serializeEmbeddedFieldsAttr(normalizedEmbeddedFields);
  if (embeddedJson) {
    root.setAttribute('data-template-embedded-fields', embeddedJson);
  }

  const totalWidth =
    sizes.labelWidth + sizes.approverColWidths.slice(0, displayCount).reduce((sum, width) => sum + width, 0);
  root.setAttribute('data-approval-line-total-width', String(totalWidth));
  root.setAttribute(
    'style',
    `width:${totalWidth}px;max-width:100%;border-collapse:collapse;table-layout:fixed;margin:8px 0;`,
  );

  const colgroup = document.createElement('colgroup');
  const labelCol = document.createElement('col');
  labelCol.setAttribute('style', `width:${sizes.labelWidth}px`);
  colgroup.appendChild(labelCol);
  sizes.approverColWidths.slice(0, displayCount).forEach((width) => {
    const col = document.createElement('col');
    col.setAttribute('style', `width:${width}px`);
    colgroup.appendChild(col);
  });
  root.appendChild(colgroup);

  const tbody = document.createElement('tbody');
  if (layout === 'role-grid') {
    appendRoleGridBody(tbody, {
      boxName,
      count: displayCount,
      sizes,
      columnPreset: normalizedPreset,
      extraRows: normalizedExtraRows,
    });
  } else if (layout === 'matrix') {
    appendMatrixBody(tbody, {
      boxName,
      count: displayCount,
      sizes,
      columnPreset: normalizedPreset,
      extraRows: normalizedExtraRows,
    });
  } else {
    appendClassicBody(tbody, { boxName, count: displayCount, sizes });
  }

  root.appendChild(tbody);
  ApplyApprovalLineSizesToTable(root, sizes, displayCount);
  return root;
}

function readLegacyApprovalLineTable(table) {
  const fieldId = table.getAttribute('data-template-field-id') || '';
  const headerRow = table.rows[0];
  const signRow = table.rows[1];
  if (!headerRow || !signRow) {
    return null;
  }

  const boxName =
    table.getAttribute('data-template-box-name') ||
    headerRow.cells[0]?.textContent?.trim() ||
    DEFAULT_APPROVAL_LINE_BOX_NAME;

  const signatureCells = signRow.cells.length > 1
    ? Array.from(signRow.cells).slice(1)
    : Array.from(signRow.cells);

  const maxApprovers = NormalizeMaxApprovers(
    table.getAttribute('data-template-max-approvers') || signatureCells.length,
  );

  return { fieldId, boxName, maxApprovers };
}

export function readTemplateApprovalLineFromElement(element) {
  if (!(element instanceof HTMLTableElement)) {
    return null;
  }
  if (element.getAttribute('data-template-field-type') !== 'approvalLine') {
    return null;
  }

  const layoutVariant = NormalizeLayoutVariant(
    element.getAttribute('data-template-layout-variant'),
  );
  const presetFromAttr = ParseJsonArrayAttr(
    element.getAttribute('data-template-column-preset'),
  );
  const extraFromAttr = ParseJsonArrayAttr(
    element.getAttribute('data-template-extra-rows'),
  );
  const embeddedFromAttr = parseEmbeddedFieldsAttr(
    element.getAttribute('data-template-embedded-fields'),
  );

  const attrBoxName = element.getAttribute('data-template-box-name')?.trim();
  const attrMax = element.getAttribute('data-template-max-approvers');
  if (attrBoxName || attrMax) {
    const sizes = ReadApprovalLineSizesFromTable(element);
    const maxApprovers = NormalizeMaxApprovers(attrMax || DEFAULT_APPROVAL_LINE_MAX_APPROVERS);
    return {
      fieldId: element.getAttribute('data-template-field-id') || '',
      boxName: attrBoxName || DEFAULT_APPROVAL_LINE_BOX_NAME,
      layoutVariant,
      maxApprovers,
      columnPreset: NormalizeColumnPreset(presetFromAttr, layoutVariant, maxApprovers),
      extraRows: NormalizeExtraRows(extraFromAttr, layoutVariant),
      embeddedFields: embeddedFromAttr,
      ...sizes,
    };
  }

  const legacy = readLegacyApprovalLineTable(element);
  if (!legacy) {
    return null;
  }
  const sizes = ReadApprovalLineSizesFromTable(element);
  return {
    ...legacy,
    layoutVariant: APPROVAL_LINE_LAYOUT_CLASSIC,
    columnPreset: [],
    extraRows: [],
    embeddedFields: [],
    ...sizes,
  };
}
