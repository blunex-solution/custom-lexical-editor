/** 결재선 레이아웃 variant — 양식마다 다른 결재선 틀 */

import { NormalizeMaxApprovers } from './TemplateApprovalLineSizes';

export const APPROVAL_LINE_LAYOUT_CLASSIC = 'classic';
export const APPROVAL_LINE_LAYOUT_ROLE_GRID = 'role-grid';
export const APPROVAL_LINE_LAYOUT_MATRIX = 'matrix';

export const APPROVAL_LINE_LAYOUT_OPTIONS = [
  { value: APPROVAL_LINE_LAYOUT_CLASSIC, label: '기본 (결재방 + 서명)' },
  { value: APPROVAL_LINE_LAYOUT_ROLE_GRID, label: '결재표 (직책 + 담당·공람·보존년한)' },
  { value: APPROVAL_LINE_LAYOUT_MATRIX, label: '매트릭스 (직책 + 수신처·발신처)' },
];

export const DEFAULT_ROLE_GRID_COLUMN_PRESET = ['부서장', '이사', '본부장', '사장'];
export const DEFAULT_MATRIX_COLUMN_PRESET = ['담당', '팀장', '부서장', '이사', '전무', '부사장', '사장'];

export const DEFAULT_ROLE_GRID_EXTRA_ROWS = [
  { key: 'circulation', label: '담당·공람', segments: 2 },
  { key: 'retention', label: '보존년한', segments: 2 },
];

export const DEFAULT_MATRIX_EXTRA_ROWS = [
  { key: 'recipient', label: '수신처', perColumn: true },
  { key: 'sender', label: '발신처', perColumn: true },
];

const VALID_LAYOUTS = new Set([
  APPROVAL_LINE_LAYOUT_CLASSIC,
  APPROVAL_LINE_LAYOUT_ROLE_GRID,
  APPROVAL_LINE_LAYOUT_MATRIX,
]);

export function NormalizeLayoutVariant(value) {
  const raw = String(value ?? '').trim();
  return VALID_LAYOUTS.has(raw) ? raw : APPROVAL_LINE_LAYOUT_CLASSIC;
}

export function GetDefaultColumnPresetForLayout(layoutVariant) {
  if (layoutVariant === APPROVAL_LINE_LAYOUT_MATRIX) {
    return [...DEFAULT_MATRIX_COLUMN_PRESET];
  }
  if (layoutVariant === APPROVAL_LINE_LAYOUT_ROLE_GRID) {
    return [...DEFAULT_ROLE_GRID_COLUMN_PRESET];
  }
  return [];
}

export function GetDefaultExtraRowsForLayout(layoutVariant) {
  if (layoutVariant === APPROVAL_LINE_LAYOUT_MATRIX) {
    return DEFAULT_MATRIX_EXTRA_ROWS.map((row) => ({ ...row }));
  }
  if (layoutVariant === APPROVAL_LINE_LAYOUT_ROLE_GRID) {
    return DEFAULT_ROLE_GRID_EXTRA_ROWS.map((row) => ({ ...row }));
  }
  return [];
}

export function NormalizeColumnPreset(preset, layoutVariant, maxApprovers) {
  const count = NormalizeMaxApprovers(maxApprovers);
  const source = Array.isArray(preset) ? preset : [];
  const defaults = GetDefaultColumnPresetForLayout(layoutVariant);
  const merged = source.length ? source : defaults;
  const next = merged
    .map((item) => String(item ?? '').trim())
    .filter(Boolean)
    .slice(0, count);

  if (layoutVariant === APPROVAL_LINE_LAYOUT_CLASSIC) {
    return [];
  }

  while (next.length < Math.min(defaults.length, count)) {
    next.push(defaults[next.length] || '');
  }

  return next.slice(0, count);
}

export function NormalizeExtraRows(rows, layoutVariant) {
  const defaults = GetDefaultExtraRowsForLayout(layoutVariant);
  const source = Array.isArray(rows) ? rows : [];

  const normalizeOne = (raw, index, fallback = {}) => {
    const segments = parseInt(String(raw?.segments ?? fallback.segments ?? 1), 10);
    const perColumn = raw?.perColumn ?? fallback.perColumn ?? false;
    const key =
      String(raw?.key ?? fallback.key ?? `extra-${index}`).trim() || `extra-${index}`;
    const label =
      String(raw?.label ?? fallback.label ?? '').trim() ||
      fallback.label ||
      `항목 ${index + 1}`;
    return {
      key,
      label,
      perColumn: Boolean(perColumn),
      segments: Number.isFinite(segments) && segments > 0 ? segments : 1,
    };
  };

  if (!defaults.length) {
    return source.map((row, index) => normalizeOne(row, index));
  }

  const defaultKeys = new Set(defaults.map((row) => row.key));
  const merged = defaults.map((defaultRow, index) => {
    const found =
      source.find((row) => row?.key === defaultRow.key) || source[index];
    return normalizeOne(found || {}, index, defaultRow);
  });

  source.forEach((row, index) => {
    if (!row?.key || defaultKeys.has(row.key)) {
      return;
    }
    merged.push(normalizeOne(row, merged.length + index));
  });

  return merged;
}

export function CreateApprovalLineExtraRow(label = '항목') {
  const key = `extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    key,
    label: String(label || '항목').trim() || '항목',
    segments: 1,
    perColumn: false,
  };
}

export function ResolveExtraRowSegments(row, columnCount) {
  if (row?.perColumn) {
    return Math.max(1, columnCount);
  }
  return Math.max(1, row?.segments || 1);
}

export function ParseJsonArrayAttr(raw) {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function SerializeJsonArrayAttr(value) {
  if (!Array.isArray(value) || !value.length) {
    return '';
  }
  return JSON.stringify(value);
}

/**
 * 디자인·기안 모드별 표시 열 수
 */
export function ResolveActiveColumnCount({
  layoutVariant,
  maxApprovers,
  columnPreset,
  approvalSteps = [],
  isDraft = false,
  isTemplatePreview = false,
} = {}) {
  const max = NormalizeMaxApprovers(maxApprovers);
  const preset = NormalizeColumnPreset(columnPreset, layoutVariant, max);
  const stepCount = Array.isArray(approvalSteps) ? approvalSteps.length : 0;
  const useDesignColumnCount =
    !isDraft ||
    isTemplatePreview ||
    layoutVariant === APPROVAL_LINE_LAYOUT_MATRIX ||
    layoutVariant === APPROVAL_LINE_LAYOUT_ROLE_GRID;

  if (layoutVariant === APPROVAL_LINE_LAYOUT_CLASSIC) {
    if (useDesignColumnCount) {
      return max;
    }
    return Math.min(max, Math.max(1, stepCount || 1));
  }

  const presetCount = Math.max(preset.length, 1);
  if (useDesignColumnCount) {
    return Math.min(max, presetCount);
  }

  return Math.min(max, Math.max(presetCount, stepCount || 1));
}

export function BuildExtraRowColspans(columnCount, segments) {
  const count = Math.max(1, columnCount);
  const segmentCount = Math.max(1, segments);
  const base = Math.floor(count / segmentCount);
  let remainder = count % segmentCount;
  const spans = [];

  for (let index = 0; index < segmentCount; index += 1) {
    const span = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) {
      remainder -= 1;
    }
    spans.push(Math.max(1, span));
  }

  return spans;
}

export function GetApprovalLineExtraValueKey(fieldId, rowKey) {
  return `approvalLine-${fieldId}-${rowKey}`;
}
