/**
 * Lexical Playground 스타일 용지 크기 (편집 화면 + 인쇄)
 */
export const PAGE_LAYOUT_STORAGE_KEY = 'pol-basic-01-page-layout';

export const PAGE_SIZES = [
  { id: 'pageless', label: 'Pageless', labelKo: '페이지 없음', widthMm: null, heightMm: null },
  { id: 'a4', label: 'A4 (8.27" x 11.69")', labelKo: 'A4', widthMm: 210, heightMm: 297 },
  { id: 'letter', label: 'Letter (8.5" x 11")', labelKo: 'Letter', widthMm: 216, heightMm: 279 },
  { id: 'legal', label: 'Legal (8.5" x 14")', labelKo: 'Legal', widthMm: 216, heightMm: 356 },
  { id: 'tabloid', label: 'Tabloid (11" x 17")', labelKo: 'Tabloid', widthMm: 279, heightMm: 432 },
  { id: 'a3', label: 'A3 (11.69" x 16.54")', labelKo: 'A3', widthMm: 297, heightMm: 420 },
  { id: 'a5', label: 'A5 (5.83" x 8.27")', labelKo: 'A5', widthMm: 148, heightMm: 210 },
  { id: 'b4', label: 'B4 (9.84" x 13.90")', labelKo: 'B4', widthMm: 250, heightMm: 353 },
  { id: 'b5', label: 'B5 (6.93" x 9.84")', labelKo: 'B5', widthMm: 176, heightMm: 250 },
  {
    id: 'statement',
    label: 'Statement (5.5" x 8.5")',
    labelKo: 'Statement',
    widthMm: 140,
    heightMm: 216,
  },
  {
    id: 'executive',
    label: 'Executive (7.25" x 10.5")',
    labelKo: 'Executive',
    widthMm: 184,
    heightMm: 267,
  },
  { id: 'folio', label: 'Folio (8.5" x 13")', labelKo: 'Folio', widthMm: 216, heightMm: 330 },
];

export const PAGE_ORIENTATIONS = [
  { id: 'portrait', label: '세로' },
  { id: 'landscape', label: '가로' },
];

/** 제품 기본: 항상 A4 세로 */
export const A4_PAGE_LAYOUT = {
  pageSizeId: 'a4',
  orientation: 'portrait',
};

const DEFAULT_LAYOUT = { ...A4_PAGE_LAYOUT };

export function mmToPx(mm) {
  return (mm * 96) / 25.4;
}

/** A4 한 장 높이(px) — 편집 화면 페이지 나눔 가이드용 */
export function getA4PageHeightPx(orientation = A4_PAGE_LAYOUT.orientation) {
  const dims = getPageDimensionsMm('a4', orientation);
  return dims.heightMm ? mmToPx(dims.heightMm) : mmToPx(297);
}

/** 저장값과 무관하게 A4 세로만 사용 */
export function normalizePageLayout() {
  return { ...A4_PAGE_LAYOUT };
}

/** A4 본문 좌·우 여백(mm) — 동일 너비 */
export const PAGE_MARGIN_X_MM = 20;
export const PAGE_MARGIN_TOP_MM = 15;
export const PAGE_MARGIN_BOTTOM_MM = 15;

/** 편집·인쇄 최대 쪽 수 */
export const MAX_PAGE_COUNT = 2;

/** 에디터 본문(content-editable)과 인쇄 미리보기가 동일한 여백을 쓰도록 고정 */
export const PAGE_CONTENT_PADDING = {
  top: `${PAGE_MARGIN_TOP_MM}mm`,
  right: `${PAGE_MARGIN_X_MM}mm`,
  bottom: `${PAGE_MARGIN_BOTTOM_MM}mm`,
  left: `${PAGE_MARGIN_X_MM}mm`,
};

export function getPageContentPaddingCss() {
  return `${PAGE_CONTENT_PADDING.top} ${PAGE_CONTENT_PADDING.right} ${PAGE_CONTENT_PADDING.bottom} ${PAGE_CONTENT_PADDING.left}`;
}

export function getPageSizeById(id) {
  return PAGE_SIZES.find((s) => s.id === id) || PAGE_SIZES.find((s) => s.id === 'a4');
}

export function loadStoredPageLayout() {
  return normalizePageLayout();
}

export function saveStoredPageLayout(layout) {
  try {
    localStorage.setItem(PAGE_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    /* ignore */
  }
}

/** @returns {{ widthMm: number|null, heightMm: number|null, pageSizeId: string, orientation: string }} */
export function getPageDimensionsMm(pageSizeId, orientation) {
  const size = getPageSizeById(pageSizeId);
  if (!size.widthMm || !size.heightMm) {
    return {
      widthMm: null,
      heightMm: null,
      pageSizeId: size.id,
      orientation,
    };
  }
  if (orientation === 'landscape') {
    return {
      widthMm: size.heightMm,
      heightMm: size.widthMm,
      pageSizeId: size.id,
      orientation,
    };
  }
  return {
    widthMm: size.widthMm,
    heightMm: size.heightMm,
    pageSizeId: size.id,
    orientation,
  };
}

export function getPageLayoutCssVars(pageSizeId, orientation) {
  const dims = getPageDimensionsMm(pageSizeId, orientation);
  if (!dims.widthMm) {
    return {};
  }
  return {
    '--pol-page-width': `${dims.widthMm}mm`,
    '--pol-page-min-height': `${dims.heightMm}mm`,
    '--pol-page-padding-top': PAGE_CONTENT_PADDING.top,
    '--pol-page-padding-bottom': PAGE_CONTENT_PADDING.bottom,
    '--pol-page-padding-x': PAGE_CONTENT_PADDING.left,
    '--pol-page-max-count': String(MAX_PAGE_COUNT),
    '--pol-page-content-width': `${dims.widthMm - PAGE_MARGIN_X_MM * 2}mm`,
  };
}

/** 인쇄 iframe용 @page 및 미리보기 치수 */
export function getPrintPageStyleBlock(pageSizeId, orientation) {
  const dims = getPageDimensionsMm(pageSizeId, orientation);
  if (!dims.widthMm) {
    return `
  @page {
    size: auto;
    margin: 12mm 15mm;
  }

  @media screen {
    .pol-lex-print-page {
      width: min(100%, 210mm);
      min-height: auto;
      margin: 0 auto;
      padding: 12mm 15mm;
    }
  }
`;
  }

  const w = dims.widthMm;
  const h = dims.heightMm;
  const pad = getPageContentPaddingCss();
  return `
  @page {
    size: ${w}mm ${h}mm;
    margin: 0;
  }

  @media screen {
    .pol-lex-print-page {
      width: ${w}mm;
      min-height: ${h}mm;
      padding: ${pad};
      box-sizing: border-box;
    }
  }

  @media print {
    .pol-lex-print-page {
      width: ${w}mm;
      min-height: ${h}mm;
      padding: ${pad};
      box-sizing: border-box;
    }
  }
`;
}
