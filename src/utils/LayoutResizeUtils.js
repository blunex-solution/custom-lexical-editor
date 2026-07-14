import { parseLayoutColumnSpecs } from './TableLayoutUtils';

const LAYOUT_GAP_PX = 12;
/** A4 본문 안 열 최소 너비(px) — 글/결재 각각 */
const MIN_COLUMN_PX = 72;

export function getLayoutGapPx() {
  return LAYOUT_GAP_PX;
}

/** 컨테이너 실제 너비 기준 동적 clamp (A4 본문 폭 안에서만 조절) */
export function clampColumnRatioForContainer(ratio, containerWidthPx) {
  const inner = Math.max(containerWidthPx - LAYOUT_GAP_PX, 1);
  const minRatio = Math.min(0.38, MIN_COLUMN_PX / inner);
  const maxRatio = 1 - minRatio;
  return Math.min(maxRatio, Math.max(minRatio, ratio));
}

function parseWeightFromSpec(spec) {
  const part = String(spec ?? '').trim();
  const minmax = part.match(/^minmax\([^,]+,\s*([\d.]+)fr\)$/i);
  if (minmax) return parseFloat(minmax[1]) || 1;
  const fr = part.match(/^([\d.]+)fr$/i);
  if (fr) return parseFloat(fr[1]) || 1;
  const pct = part.match(/^([\d.]+)%$/);
  if (pct) return parseFloat(pct[1]) || 1;
  return 1;
}

/** "2fr 1fr" / "minmax(0, 2fr) minmax(0, 1fr)" → [2, 1] */
export function parseTemplateColumnWeights(template) {
  return parseLayoutColumnSpecs(template).map(parseWeightFromSpec);
}

export function normalizeColumnSpec(spec) {
  const part = String(spec ?? '').trim();
  if (!part) return 'minmax(0, 1fr)';
  if (part.startsWith('minmax(')) return part;
  if (/^[\d.]+%$/.test(part)) return part;
  if (/^[\d.]+px$/i.test(part)) return part;
  const fr = part.match(/^([\d.]+)fr$/i);
  if (fr) return `minmax(0, ${fr[1]}fr)`;
  return 'minmax(0, 1fr)';
}

export function normalizeLayoutTemplate(template) {
  const specs = parseLayoutColumnSpecs(template);
  if (!specs.length) return 'minmax(0, 1fr) minmax(0, 1fr)';
  return specs.map(normalizeColumnSpec).join(' ');
}

/** 두 열 비율(0~1) → minmax(0, Nfr) minmax(0, Mfr) */
export function buildTwoColumnTemplate(leftRatio, containerWidthPx) {
  const width = containerWidthPx || 400;
  const ratio = clampColumnRatioForContainer(leftRatio, width);
  const leftWeight = Math.max(1, Math.round(ratio * 100));
  const rightWeight = Math.max(1, Math.round((1 - ratio) * 100));
  return `minmax(0, ${leftWeight}fr) minmax(0, ${rightWeight}fr)`;
}

export function ratioFromTemplate(template) {
  const weights = parseTemplateColumnWeights(template);
  if (weights.length !== 2) return 2 / 3;
  const sum = weights[0] + weights[1];
  if (!sum) return 2 / 3;
  return weights[0] / sum;
}

/** 포인터 X → 왼쪽 열 비율 (A4 본문 컨테이너 기준) */
export function ratioFromPointer(containerEl, clientX) {
  const rect = containerEl.getBoundingClientRect();
  const innerWidth = Math.max(rect.width - LAYOUT_GAP_PX, 1);
  const offset = clientX - rect.left - LAYOUT_GAP_PX / 2;
  const raw = offset / innerWidth;
  return clampColumnRatioForContainer(raw, rect.width);
}

export function applyLayoutSplitToElement(containerEl, leftRatio) {
  const width = containerEl.getBoundingClientRect().width;
  const ratio = clampColumnRatioForContainer(leftRatio, width);
  const template = buildTwoColumnTemplate(ratio, width);
  containerEl.style.gridTemplateColumns = template;
  containerEl.setAttribute('data-template-columns', template);
  containerEl.setAttribute('data-layout-split', String(Math.round(ratio * 10000) / 10000));
  return template;
}

/** meta-approval-split 등 2열 표 — td 너비 비율 조절 */
export function applySplitTableColumns(tableEl, leftRatio) {
  const row = tableEl.querySelector(':scope > tbody > tr, :scope > tr');
  const cells = row
    ? Array.from(row.children).filter(
        (cell) => cell.tagName === 'TD' || cell.tagName === 'TH',
      )
    : [];
  if (cells.length !== 2) {
    return null;
  }

  const width = tableEl.getBoundingClientRect().width;
  const ratio = clampColumnRatioForContainer(leftRatio, width);
  const leftPct = Math.round(ratio * 1000) / 10;
  const rightPct = Math.round((1 - ratio) * 1000) / 10;

  cells[0].style.width = `${leftPct}%`;
  cells[1].style.width = `${rightPct}%`;
  tableEl.setAttribute('data-layout-split', String(Math.round(ratio * 10000) / 10000));
  return ratio;
}

export function ratioFromPointerOnRect(rect, clientX, gapPx = LAYOUT_GAP_PX) {
  const innerWidth = Math.max(rect.width - gapPx, 1);
  const offset = clientX - rect.left - gapPx / 2;
  const raw = offset / innerWidth;
  return clampColumnRatioForContainer(raw, rect.width);
}
