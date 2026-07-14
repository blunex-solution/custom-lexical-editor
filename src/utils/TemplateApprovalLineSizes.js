/** 결재선 표 — 열·행 크기 기본값·정규화·DOM 반영 */

export const APPROVAL_LINE_MIN_APPROVERS = 1;
export const APPROVAL_LINE_MAX_APPROVERS = 10;
export const DEFAULT_APPROVAL_LINE_MAX_APPROVERS = 3;

export function NormalizeMaxApprovers(value) {
  const parsed = parseInt(String(value ?? ''), 10);
  if (Number.isNaN(parsed)) {
    return DEFAULT_APPROVAL_LINE_MAX_APPROVERS;
  }
  return Math.min(
    APPROVAL_LINE_MAX_APPROVERS,
    Math.max(APPROVAL_LINE_MIN_APPROVERS, parsed),
  );
}

export const DEFAULT_APPROVAL_LINE_LABEL_WIDTH = 28;
export const DEFAULT_APPROVAL_LINE_HEADER_HEIGHT = 22;
export const DEFAULT_APPROVAL_LINE_SIGN_HEIGHT = 48;
export const DEFAULT_APPROVAL_LINE_EXTRA_ROW_HEIGHT = 32;
export const DEFAULT_APPROVAL_LINE_APPROVER_COL_WIDTH = 72;

export const MIN_APPROVAL_LINE_LABEL_WIDTH = 20;
export const MIN_APPROVAL_LINE_APPROVER_COL_WIDTH = 36;
export const MIN_APPROVAL_LINE_HEADER_HEIGHT = 14;
export const MIN_APPROVAL_LINE_SIGN_HEIGHT = 28;
export const MIN_APPROVAL_LINE_EXTRA_ROW_HEIGHT = 18;

export function NormalizeApproverColWidths(widths, maxApprovers) {
  const count = NormalizeMaxApprovers(maxApprovers);
  const source = Array.isArray(widths) ? widths : [];
  const next = [];
  for (let index = 0; index < count; index += 1) {
    const raw = source[index];
    const parsed = parseInt(String(raw ?? ''), 10);
    next.push(
      Number.isFinite(parsed) && parsed > 0
        ? parsed
        : DEFAULT_APPROVAL_LINE_APPROVER_COL_WIDTH,
    );
  }
  return next;
}

export function BuildDefaultApprovalLineSizes(maxApprovers) {
  return {
    labelWidth: DEFAULT_APPROVAL_LINE_LABEL_WIDTH,
    approverColWidths: NormalizeApproverColWidths([], maxApprovers),
    headerHeight: DEFAULT_APPROVAL_LINE_HEADER_HEIGHT,
    signHeight: DEFAULT_APPROVAL_LINE_SIGN_HEIGHT,
    extraRowHeight: DEFAULT_APPROVAL_LINE_EXTRA_ROW_HEIGHT,
  };
}

export function NormalizeApprovalLineSizes(raw, maxApprovers) {
  const defaults = BuildDefaultApprovalLineSizes(maxApprovers);
  const source = raw && typeof raw === 'object' ? raw : {};
  const labelParsed = parseInt(String(source.labelWidth ?? ''), 10);
  const headerParsed = parseInt(String(source.headerHeight ?? ''), 10);
  const signParsed = parseInt(String(source.signHeight ?? ''), 10);
  const extraRowParsed = parseInt(String(source.extraRowHeight ?? ''), 10);

  return {
    labelWidth:
      Number.isFinite(labelParsed) && labelParsed > 0
        ? labelParsed
        : defaults.labelWidth,
    approverColWidths: NormalizeApproverColWidths(
      source.approverColWidths,
      maxApprovers,
    ),
    headerHeight:
      Number.isFinite(headerParsed) && headerParsed > 0
        ? headerParsed
        : defaults.headerHeight,
    signHeight:
      Number.isFinite(signParsed) && signParsed > 0
        ? signParsed
        : defaults.signHeight,
    extraRowHeight:
      Number.isFinite(extraRowParsed) && extraRowParsed > 0
        ? extraRowParsed
        : defaults.extraRowHeight,
  };
}

function parseColWidthsAttr(raw) {
  if (!raw) {
    return [];
  }
  return String(raw)
    .split(',')
    .map((part) => parseInt(part.trim(), 10))
    .filter((value) => Number.isFinite(value) && value > 0);
}

export function ReadApprovalLineSizesFromTable(table) {
  if (!(table instanceof HTMLTableElement)) {
    return null;
  }

  const maxApprovers = NormalizeMaxApprovers(
    table.getAttribute('data-template-max-approvers'),
  );
  const attrColWidths = parseColWidthsAttr(
    table.getAttribute('data-approval-line-col-widths'),
  );

  const cols = table.querySelectorAll('colgroup > col');
  const labelColWidth = parseInt(
    cols[0]?.getAttribute('style')?.match(/width:\s*(\d+)/i)?.[1] ||
      table.getAttribute('data-approval-line-label-width') ||
      '',
    10,
  );

  const approverColWidths = [];
  for (let index = 0; index < maxApprovers; index += 1) {
    const col = cols[index + 1];
    const fromCol = parseInt(
      col?.getAttribute('style')?.match(/width:\s*(\d+)/i)?.[1] || '',
      10,
    );
    const fromAttr = attrColWidths[index];
    const value = fromCol || fromAttr;
    approverColWidths.push(
      Number.isFinite(value) && value > 0
        ? value
        : DEFAULT_APPROVAL_LINE_APPROVER_COL_WIDTH,
    );
  }

  const headerCell = table.querySelector('.pol-template-approval-line-header');
  const signCell = table.querySelector('.pol-template-approval-line-sign');
  const headerHeight = parseInt(
    table.getAttribute('data-approval-line-header-height') ||
      headerCell?.style.height?.replace(/px$/, '') ||
      '',
    10,
  );
  const signHeight = parseInt(
    table.getAttribute('data-approval-line-sign-height') ||
      signCell?.style.height?.replace(/px$/, '') ||
      '',
    10,
  );
  const extraCell = table.querySelector('.pol-template-approval-line-extra-cell');
  const extraRowHeight = parseInt(
    table.getAttribute('data-approval-line-extra-row-height') ||
      extraCell?.style.height?.replace(/px$/, '') ||
      '',
    10,
  );

  return NormalizeApprovalLineSizes(
    {
      labelWidth: labelColWidth,
      approverColWidths,
      headerHeight,
      signHeight,
      extraRowHeight,
    },
    maxApprovers,
  );
}

export function ApplyApprovalLineSizesToTable(table, sizes, maxApprovers, options = {}) {
  if (!(table instanceof HTMLTableElement) || !sizes) {
    return;
  }

  const { isDraft = false } = options;
  const normalized = NormalizeApprovalLineSizes(sizes, maxApprovers);
  table.setAttribute('data-approval-line-draft-mode', isDraft ? '1' : '0');
  table.setAttribute('data-approval-line-label-width', String(normalized.labelWidth));
  table.setAttribute('data-approval-line-header-height', String(normalized.headerHeight));
  table.setAttribute('data-approval-line-sign-height', String(normalized.signHeight));
  table.setAttribute(
    'data-approval-line-extra-row-height',
    String(normalized.extraRowHeight),
  );
  table.setAttribute(
    'data-approval-line-col-widths',
    normalized.approverColWidths.join(','),
  );

  const cols = table.querySelectorAll('colgroup > col');
  if (cols[0] instanceof HTMLElement) {
    cols[0].style.width = `${normalized.labelWidth}px`;
  }
  normalized.approverColWidths.forEach((width, index) => {
    const col = cols[index + 1];
    if (col instanceof HTMLElement) {
      col.style.width = `${width}px`;
    }
  });

  const layoutVariant = table.getAttribute('data-template-layout-variant') || 'classic';
  const isMatrixLayout = layoutVariant === 'matrix';
  const matrixHeaderRowHeight = normalized.headerHeight;

  table.querySelectorAll('.pol-template-approval-line-header').forEach((cell) => {
    if (cell instanceof HTMLElement) {
      const height = isMatrixLayout ? matrixHeaderRowHeight : normalized.headerHeight;
      cell.style.height = `${height}px`;
      cell.style.minHeight = `${height}px`;
      cell.style.maxHeight = `${height}px`;
      cell.style.overflow = 'hidden';
    }
  });
  if (isMatrixLayout) {
    table.querySelectorAll('tr:first-child .pol-template-approval-line-row-label').forEach((cell) => {
      if (cell instanceof HTMLElement) {
        cell.style.height = `${matrixHeaderRowHeight}px`;
        cell.style.minHeight = `${matrixHeaderRowHeight}px`;
        cell.style.maxHeight = `${matrixHeaderRowHeight}px`;
        cell.style.overflow = 'hidden';
      }
    });
  }
  table.querySelectorAll('.pol-template-approval-line-sign').forEach((cell) => {
    if (cell instanceof HTMLElement) {
      cell.style.height = `${normalized.signHeight}px`;
      cell.style.minHeight = `${normalized.signHeight}px`;
      cell.style.maxHeight = `${normalized.signHeight}px`;
    }
  });
  table.querySelectorAll('.pol-template-approval-line-extra-row').forEach((row) => {
    row.querySelectorAll(
      '.pol-template-approval-line-extra-cell, .pol-template-approval-line-row-label',
    ).forEach((cell) => {
      if (cell instanceof HTMLElement) {
        cell.style.height = `${normalized.extraRowHeight}px`;
      }
    });
  });

  const labelCell = table.querySelector('.pol-template-approval-line-box-name');
  if (labelCell instanceof HTMLElement) {
    labelCell.style.width = `${normalized.labelWidth}px`;
    labelCell.style.minWidth = `${normalized.labelWidth}px`;
    labelCell.style.maxWidth = `${normalized.labelWidth}px`;
  }
  table.querySelectorAll('.pol-template-approval-line-row-label').forEach((cell) => {
    if (cell instanceof HTMLElement) {
      cell.style.width = `${normalized.labelWidth}px`;
      cell.style.minWidth = `${normalized.labelWidth}px`;
      cell.style.maxWidth = `${normalized.labelWidth}px`;
    }
  });

  const totalWidth = GetApprovalLineTotalWidth(normalized);
  table.style.width = `${totalWidth}px`;
  table.style.maxWidth = '100%';
  table.setAttribute('data-approval-line-total-width', String(totalWidth));
}

export function GetApprovalLineTotalWidth(sizes) {
  const normalized = NormalizeApprovalLineSizes(
    sizes,
    sizes?.approverColWidths?.length || DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
  );
  return (
    normalized.labelWidth +
    normalized.approverColWidths.reduce((sum, width) => sum + width, 0)
  );
}

export function GetApprovalLineTotalHeight(sizes) {
  const normalized = NormalizeApprovalLineSizes(
    sizes,
    sizes?.approverColWidths?.length || DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
  );
  return normalized.headerHeight + normalized.signHeight;
}

export function GetApprovalLineMinTotalWidth(maxApprovers) {
  const count = NormalizeMaxApprovers(maxApprovers);
  return MIN_APPROVAL_LINE_LABEL_WIDTH + MIN_APPROVAL_LINE_APPROVER_COL_WIDTH * count;
}

export function GetApprovalLineMinTotalHeight() {
  return MIN_APPROVAL_LINE_HEADER_HEIGHT + MIN_APPROVAL_LINE_SIGN_HEIGHT;
}

export function ScaleApprovalLineSizes(sizes, scaleX, scaleY, maxApprovers) {
  const base = NormalizeApprovalLineSizes(sizes, maxApprovers);
  const next = {
    labelWidth: Math.max(
      MIN_APPROVAL_LINE_LABEL_WIDTH,
      Math.round(base.labelWidth * scaleX),
    ),
    approverColWidths: base.approverColWidths.map((width) =>
      Math.max(MIN_APPROVAL_LINE_APPROVER_COL_WIDTH, Math.round(width * scaleX)),
    ),
    headerHeight: Math.max(
      MIN_APPROVAL_LINE_HEADER_HEIGHT,
      Math.round(base.headerHeight * scaleY),
    ),
    signHeight: Math.max(
      MIN_APPROVAL_LINE_SIGN_HEIGHT,
      Math.round(base.signHeight * scaleY),
    ),
    extraRowHeight: Math.max(
      MIN_APPROVAL_LINE_EXTRA_ROW_HEIGHT,
      Math.round(base.extraRowHeight * scaleY),
    ),
  };
  return NormalizeApprovalLineSizes(next, maxApprovers);
}

const APPROVAL_LINE_RESIZE_EDGE_ZONE = 12;
const APPROVAL_LINE_CORNER_ZONE = 14;

export function getApprovalLineTableCornerAtPoint(table, clientX, clientY) {
  if (!(table instanceof HTMLTableElement)) {
    return false;
  }
  const rect = table.getBoundingClientRect();
  return (
    clientX >= rect.right - APPROVAL_LINE_CORNER_ZONE &&
    clientX <= rect.right + 6 &&
    clientY >= rect.bottom - APPROVAL_LINE_CORNER_ZONE &&
    clientY <= rect.bottom + 6
  );
}

export function getApprovalLineResizeEdgeAtPoint(cellElem, clientX, clientY) {
  const rect = cellElem.getBoundingClientRect();
  const nearBottom =
    clientY >= rect.bottom - APPROVAL_LINE_RESIZE_EDGE_ZONE &&
    clientY <= rect.bottom + 4;
  const nearRight =
    clientX >= rect.right - APPROVAL_LINE_RESIZE_EDGE_ZONE &&
    clientX <= rect.right + 4;
  if (nearBottom) {
    return 'bottom';
  }
  if (nearRight) {
    return 'right';
  }
  return null;
}

export function getApprovalLineResizeModeAtPoint(table, cell, clientX, clientY) {
  if (getApprovalLineTableCornerAtPoint(table, clientX, clientY)) {
    return 'corner';
  }
  if (!(cell instanceof HTMLTableCellElement)) {
    return null;
  }
  const meta = GetApprovalLineCellMeta(cell);
  if (!meta) {
    return null;
  }
  return getApprovalLineResizeEdgeAtPoint(cell, clientX, clientY);
}

export function isApprovalLineResizeInteraction(table, cell, clientX, clientY) {
  if (!(table instanceof HTMLTableElement)) {
    return false;
  }
  return !!getApprovalLineResizeModeAtPoint(table, cell, clientX, clientY);
}

export function GetApprovalLineCellMeta(cell) {
  if (!(cell instanceof HTMLTableCellElement)) {
    return null;
  }
  const table = cell.closest('.pol-template-approval-line-table');
  if (!(table instanceof HTMLTableElement)) {
    return null;
  }

  const isLabel = cell.classList.contains('pol-template-approval-line-box-name');
  const isHeader = cell.classList.contains('pol-template-approval-line-header');
  const isSign = cell.classList.contains('pol-template-approval-line-sign');
  const extraRow = cell.closest('tr.pol-template-approval-line-extra-row');
  const isExtra = cell.classList.contains('pol-template-approval-line-extra-cell');
  const isRowLabel = cell.classList.contains('pol-template-approval-line-row-label');
  const isExtraRow = extraRow instanceof HTMLTableRowElement;
  const isExtraRowLabel = isExtraRow && isRowLabel;
  if (!isLabel && !isHeader && !isSign && !isExtra && !isRowLabel) {
    return null;
  }

  const cellMeta = {
    elem: cell,
    table,
    isLabel,
    isHeader,
    isSign,
    isExtra,
    isRowLabel,
    isExtraRow,
    isExtraRowLabel,
  };

  return {
    ...cellMeta,
    approverColIndex: resolveApproverColIndex(cell, cellMeta),
  };
}

export function resolveApproverColIndex(cell, meta) {
  if (!(cell instanceof HTMLTableCellElement) || !meta) {
    return null;
  }
  if (meta.isLabel || meta.isRowLabel) {
    return null;
  }

  if (meta.isSign) {
    return cell.cellIndex;
  }

  if (meta.isHeader) {
    const layoutVariant =
      meta.table.getAttribute('data-template-layout-variant') || 'classic';
    return layoutVariant === 'matrix' ? cell.cellIndex - 1 : cell.cellIndex - 1;
  }

  if (meta.isExtra) {
    const row = cell.parentElement;
    if (!(row instanceof HTMLTableRowElement)) {
      return null;
    }

    let approverCol = 0;
    for (let index = 0; index < row.cells.length; index += 1) {
      const td = row.cells[index];
      if (
        td.classList.contains('pol-template-approval-line-row-label') ||
        td.classList.contains('pol-template-approval-line-box-name')
      ) {
        continue;
      }
      const span = td.colSpan || 1;
      if (td === cell) {
        return approverCol + span - 1;
      }
      approverCol += span;
    }
  }

  return null;
}

export function resolveApprovalLineColResizeKind(cellMeta) {
  if (!cellMeta) {
    return null;
  }
  if (cellMeta.isLabel || cellMeta.isRowLabel) {
    return 'label';
  }
  if (cellMeta.approverColIndex != null) {
    return 'approver';
  }
  return null;
}

export function resolveApprovalLineRowHeightKind(cellMeta) {
  if (!cellMeta) {
    return null;
  }
  if (cellMeta.isExtra || (cellMeta.isRowLabel && cellMeta.isExtraRow)) {
    return 'extra';
  }
  if (cellMeta.isSign) {
    return 'sign';
  }
  if (cellMeta.isHeader) {
    const layoutVariant =
      cellMeta.table.getAttribute('data-template-layout-variant') || 'classic';
    const isDraft = cellMeta.table.getAttribute('data-approval-line-draft-mode') === '1';
    if (layoutVariant === 'matrix' && isDraft) {
      return 'sign';
    }
    return 'header';
  }
  if (cellMeta.isRowLabel && !cellMeta.isExtraRow) {
    const layoutVariant =
      cellMeta.table.getAttribute('data-template-layout-variant') || 'classic';
    if (layoutVariant === 'matrix') {
      const isDraft = cellMeta.table.getAttribute('data-approval-line-draft-mode') === '1';
      return isDraft ? 'sign' : 'header';
    }
  }
  return null;
}
