import {
  buildApprovalGridHtml,
  buildApprovalLineTableHtml,
  buildCategoryContentTableHtml,
  buildCenterMarkerHtml,
  buildColumnTableHtml,
  buildContactLineHtml,
  buildDateFieldRowHtml,
  buildDiagonalCellSampleHtml,
  buildDocMetaPanelHtml,
  buildFormTitleHtml,
  buildLogoTitleHeaderHtml,
  buildInfoGridHtml,
  buildLabelValueRowHtml,
  buildMetaApprovalSplitHtml,
  buildSectionTitleHtml,
  buildSignRowHtml,
  buildVerticalContentBlockHtml,
  DEFAULT_APPROVAL_COLUMNS,
} from './formSnippetsCore';

export {
  DEFAULT_APPROVAL_COLUMNS,
  buildApprovalGridHtml,
  buildApprovalLineTableHtml,
  buildCategoryContentTableHtml,
  buildCenterMarkerHtml,
  buildColumnTableHtml,
  buildContactLineHtml,
  buildDateFieldRowHtml,
  buildDiagonalCellSampleHtml,
  buildDocMetaPanelHtml,
  buildFormTitleHtml,
  buildLogoTitleHeaderHtml,
  buildInfoGridHtml,
  buildLabelValueRowHtml,
  buildMetaApprovalSplitHtml,
  buildSectionTitleHtml,
  buildSignRowHtml,
  buildVerticalContentBlockHtml,
};

export const FORM_SNIPPET_LABELS = {
  title: '양식 제목',
  'logo-title-header': '로고 + 양식 제목',
  'contact-line': '연락처 한 줄',
  'doc-meta': '문서정보 패널',
  'approval-grid': '다행 결재표',
  'meta-approval-split': '문서정보+결재 (2단)',
  'layout-text-table': '글 + 표 (2열)',
  'layout-approval': '결재란 (글 + 표)',
  'approval-line': '결재란 (1행)',
  'label-row': '라벨 + 입력칸',
  'vertical-content': '세로 라벨 + 본문',
  'date-row': '날짜 항목',
  'sign-row': '서명/확인 칸',
  'info-grid': '2열 정보표',
  'section-title': '번호 섹션 제목',
  'center-marker': '가운데 구분문구',
  'column-table': 'N열 데이터표',
  'category-content': '구분/내용+중첩표',
  'diagonal-cell': '대각선 셀 예시',
};

/** @param {keyof typeof FORM_SNIPPET_LABELS} snippetId */
export function buildFormSnippetHtml(snippetId, options = {}) {
  switch (snippetId) {
    case 'title':
      return buildFormTitleHtml(options);
    case 'logo-title-header':
      return buildLogoTitleHeaderHtml(options);
    case 'contact-line':
      return buildContactLineHtml(options);
    case 'doc-meta':
      return buildDocMetaPanelHtml(options);
    case 'approval-grid':
      return buildApprovalGridHtml(options);
    case 'meta-approval-split':
      return buildMetaApprovalSplitHtml(options);
    case 'label-row':
      return buildLabelValueRowHtml(options);
    case 'vertical-content':
      return buildVerticalContentBlockHtml(options);
    case 'approval-line':
      return buildApprovalLineTableHtml(options);
    case 'date-row':
      return buildDateFieldRowHtml(options);
    case 'sign-row':
      return buildSignRowHtml(options);
    case 'info-grid':
      return buildInfoGridHtml(options);
    case 'section-title':
      return buildSectionTitleHtml(options);
    case 'center-marker':
      return buildCenterMarkerHtml(options);
    case 'column-table':
      return buildColumnTableHtml(options);
    case 'category-content':
      return buildCategoryContentTableHtml(options);
    case 'diagonal-cell':
      return buildDiagonalCellSampleHtml();
    default:
      return '';
  }
}

export function parseApproversInput(raw, fallback = DEFAULT_APPROVAL_COLUMNS) {
  const list = String(raw ?? '')
    .split(/[,，/|]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length ? list : fallback;
}

export function parseTableSizeInput(sizeText, fallback = { rows: 4, cols: 4 }) {
  const m = String(sizeText ?? '').trim().match(/^(\d{1,2})\s*[xX×]\s*(\d{1,2})$/);
  if (!m) return fallback;
  return {
    rows: Math.min(20, Math.max(1, parseInt(m[1], 10))),
    cols: Math.min(20, Math.max(1, parseInt(m[2], 10))),
  };
}
