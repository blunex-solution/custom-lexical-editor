import {
  FORM_CELL,
  FORM_LABEL,
  FORM_SIGN,
  FORM_VLABEL,
} from './formSnippetStyles';

/** 결재란 기본 열 (개수·이름은 삽입 시 입력) */
export const DEFAULT_APPROVAL_COLUMNS = ['기안', '검토', '승인', '전결'];

export function escapeFormText(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 가운데 정렬 양식 제목 */
export function buildFormTitleHtml({ title = '양식 제목' } = {}) {
  return `
<p style="text-align:center;margin:12px 0 16px;" data-form-snippet="title">
<span style="font-size:20px;font-weight:bold;letter-spacing:0.08em;border-bottom:3px double #000;padding-bottom:4px;display:inline-block;">${escapeFormText(title)}</span>
</p>
`.trim();
}

/** 로고(이미지) + 가운데 양식 제목 — 업무 처리 요청서 상단 */
export function buildLogoTitleHeaderHtml({
  title = '업무 처리 요청서',
  logoSrc = '',
  logoAlt = '로고',
} = {}) {
  const logoBlock = logoSrc
    ? `<img src="${escapeFormText(logoSrc)}" alt="${escapeFormText(logoAlt)}" width="88" style="display:block;max-width:100%;height:auto;" />`
    : `<span style="font-size:18px;font-weight:bold;color:#e85d04;letter-spacing:-0.02em;">⌐SEOWON</span>`;

  return `
<table style="width:100%;border-collapse:collapse;margin:8px 0 16px;table-layout:fixed;" data-form-snippet="logo-title-header">
<colgroup>
<col style="width:112px" />
<col />
<col style="width:112px" />
</colgroup>
<tbody>
<tr>
<td style="vertical-align:middle;border:none;padding:0;">${logoBlock}</td>
<td style="text-align:center;vertical-align:middle;border:none;padding:0 8px;">
<span style="font-size:20px;font-weight:bold;letter-spacing:0.08em;border-bottom:3px double #000;padding-bottom:4px;display:inline-block;">${escapeFormText(title)}</span>
</td>
<td style="border:none;padding:0;" aria-hidden="true">&nbsp;</td>
</tr>
</tbody>
</table>
`.trim();
}

/** 라벨 + 입력 1행 */
export function buildLabelValueRowHtml({
  label = '항목',
  minHeight = 28,
  labelWidth = '20%',
} = {}) {
  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="label-row">
<colgroup><col style="width:${labelWidth}" /><col /></colgroup>
<tbody>
<tr>
<td style="${FORM_LABEL}">${escapeFormText(label)}</td>
<td style="${FORM_CELL}min-height:${minHeight}px;">&nbsp;</td>
</tr>
</tbody>
</table>
`.trim();
}

/** 세로 라벨 + 본문 */
export function buildVerticalContentBlockHtml({
  label = '내용',
  minHeight = 200,
  hint = '',
} = {}) {
  const hintBlock = hint
    ? `<p style="margin:0;color:#888;font-size:10px;">${escapeFormText(hint)}</p>`
    : '';

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="vertical-content">
<colgroup><col style="width:28px" /><col /></colgroup>
<tbody>
<tr>
<td style="${FORM_VLABEL}">${escapeFormText(label)}</td>
<td style="${FORM_CELL}min-height:${minHeight}px;vertical-align:top;padding:8px 10px;">${hintBlock}&nbsp;</td>
</tr>
</tbody>
</table>
`.trim();
}

/** 결재란 — 열 이름·개수 유동 */
export function buildApprovalLineTableHtml({
  approvers = DEFAULT_APPROVAL_COLUMNS,
  signRowCount = 1,
} = {}) {
  const cols = approvers.length || 1;
  const headerCells = approvers
    .map((name) => `<td style="${FORM_LABEL}">${escapeFormText(name)}</td>`)
    .join('');
  const signRow = `<tr>${approvers.map(() => `<td style="${FORM_SIGN}"></td>`).join('')}</tr>`;
  const signRows = Array.from({ length: Math.max(1, signRowCount) }, () => signRow).join('');

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="approval-line">
<colgroup>
<col style="width:40px" />
${Array.from({ length: cols }, () => '<col />').join('')}
</colgroup>
<tbody>
<tr>
<td style="${FORM_LABEL}">결재</td>
${headerCells}
</tr>
${signRows}
</tbody>
</table>
`.trim();
}

/** 날짜 입력 */
export function buildDateFieldRowHtml({
  leftLabel = '일자',
  rightLabel = '',
} = {}) {
  if (!rightLabel) {
    return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="date-row">
<tbody>
<tr>
<td style="${FORM_LABEL}width:18%;">${escapeFormText(leftLabel)}</td>
<td style="${FORM_CELL}">&nbsp;&nbsp;&nbsp;년&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;일</td>
</tr>
</tbody>
</table>
`.trim();
  }

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="date-row">
<tbody>
<tr>
<td style="${FORM_LABEL}width:14%;">${escapeFormText(leftLabel)}</td>
<td style="${FORM_CELL}width:36%;">&nbsp;&nbsp;&nbsp;년&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;일</td>
<td style="${FORM_LABEL}width:14%;">${escapeFormText(rightLabel)}</td>
<td style="${FORM_CELL}">&nbsp;&nbsp;&nbsp;년&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;일</td>
</tr>
</tbody>
</table>
`.trim();
}

/** 서명·확인 칸 */
export function buildSignRowHtml({
  labels = ['담당', '확인', '승인'],
  cellHeight = 48,
} = {}) {
  const cells = labels
    .map(
      (name) => `
<td style="${FORM_LABEL}">${escapeFormText(name)}</td>
<td style="${FORM_SIGN}height:${cellHeight}px;"></td>`
    )
    .join('');

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="sign-row">
<tbody>
<tr>${cells}</tr>
</tbody>
</table>
`.trim();
}

/** 2열 정보표 */
export function buildInfoGridHtml({
  rows = 3,
  leftHeader = '항목',
  rightHeader = '내용',
} = {}) {
  const body = Array.from({ length: Math.max(1, rows) }, () => `
<tr>
<td style="${FORM_LABEL}">&nbsp;</td>
<td style="${FORM_CELL}">&nbsp;</td>
</tr>`).join('');

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="info-grid">
<colgroup><col style="width:22%" /><col /></colgroup>
<tbody>
<tr>
<td style="${FORM_LABEL}">${escapeFormText(leftHeader)}</td>
<td style="${FORM_LABEL}">${escapeFormText(rightHeader)}</td>
</tr>
${body}
</tbody>
</table>
`.trim();
}

/** 연락처·내선 한 줄 (결과보고 상단 등) */
export function buildContactLineHtml({
  text = '전화 / 팩스 / 담당자 정보를 입력하세요.',
} = {}) {
  return `
<p style="margin:4px 0 8px;font-size:10px;text-align:center;color:#333;border-bottom:1px solid #ccc;padding-bottom:4px;" data-form-snippet="contact-line">
${escapeFormText(text)}
</p>
`.trim();
}

/**
 * 문서 메타 (문서번호·수신·참조·발신·제목 등 + 우측 날짜)
 * @param {{ fields?: string[], datePlaceholder?: string }} [options]
 */
export function buildDocMetaPanelHtml({
  fields = ['문서번호', '수신', '참조', '협조', '발신', '제목'],
  datePlaceholder = 'YYYY. MM. DD.',
} = {}) {
  const normalized = fields.length ? fields : ['문서번호', '수신', '제목'];
  const rowSpan = normalized.length;
  const rows = normalized
    .map((field, index) => {
      const dateCell =
        index === 0
          ? `<td rowspan="${rowSpan}" style="${FORM_CELL}width:18%;vertical-align:middle;text-align:center;">${escapeFormText(datePlaceholder)}</td>`
          : '';
      return `
<tr>
<td style="${FORM_LABEL}width:12%;">${escapeFormText(field)}</td>
<td style="${FORM_CELL}">&nbsp;</td>
${dateCell}
</tr>`;
    })
    .join('');

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="doc-meta">
<tbody>
${rows}
</tbody>
</table>
`.trim();
}

/**
 * 다행 결재표 (결과보고 스타일 — 행·열 이름 입력)
 * @param {{ rowLabels?: string[], colLabels?: string[], rowHeight?: number }} [options]
 */
export function buildApprovalGridHtml({
  rowLabels = ['결재', '담당·공람', '보존년한'],
  colLabels = ['부서장', '이사', '본부장', '사장'],
  rowHeight = 36,
} = {}) {
  const cols = colLabels.length || 1;
  const headerCells = colLabels
    .map((name) => `<td style="${FORM_LABEL}">${escapeFormText(name)}</td>`)
    .join('');
  const bodyRows = rowLabels
    .map((rowLabel) => {
      const cells = colLabels
        .map(() => `<td style="${FORM_CELL}height:${rowHeight}px;">&nbsp;</td>`)
        .join('');
      return `
<tr>
<td style="${FORM_LABEL}width:10%;">${escapeFormText(rowLabel)}</td>
${cells}
</tr>`;
    })
    .join('');

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="approval-grid">
<colgroup>
<col style="width:10%" />
${Array.from({ length: cols }, () => '<col />').join('')}
</colgroup>
<tbody>
<tr>
<td style="${FORM_LABEL}">&nbsp;</td>
${headerCells}
</tr>
${bodyRows}
</tbody>
</table>
`.trim();
}

/** 문서정보(좌) + 결재표(우) 2단 배치 */
export function buildMetaApprovalSplitHtml({
  fields = ['문서번호', '수신', '참조', '협조', '발신', '제목'],
  rowLabels = ['결재', '담당·공람', '보존년한'],
  colLabels = ['부서장', '이사', '본부장', '사장'],
} = {}) {
  return `
<table style="width:100%;border-collapse:collapse;border:none;margin:6px 0;" data-form-snippet="meta-approval-split" data-layout-split="0.58">
<tbody>
<tr>
<td style="border:none;vertical-align:top;width:58%;padding:0 6px 0 0;">
${buildDocMetaPanelHtml({ fields })}
</td>
<td style="border:none;vertical-align:top;width:42%;padding:0;">
${buildApprovalGridHtml({ rowLabels, colLabels, rowHeight: 32 })}
</td>
</tr>
</tbody>
</table>
`.trim();
}

/** 번호 섹션 제목 — "1. 개요" */
export function buildSectionTitleHtml({
  number = '1',
  title = '개요',
} = {}) {
  return `
<p style="margin:14px 0 6px;font-size:12px;font-weight:bold;" data-form-snippet="section-title">
${escapeFormText(number)}. ${escapeFormText(title)}
</p>
`.trim();
}

/** 가운데 구분 문구 — "--- 아 래 ---" / "--끝--" */
export function buildCenterMarkerHtml({ text = '--- 아 래 ---' } = {}) {
  return `
<p style="margin:12px 0;text-align:center;font-size:11px;letter-spacing:0.2em;" data-form-snippet="center-marker">
${escapeFormText(text)}
</p>
`.trim();
}

/** N열 데이터 표 (현황/결과 비교 등) */
export function buildColumnTableHtml({
  headers = ['구분', '현황', '결과'],
  dataRows = 2,
  minRowHeight = 80,
} = {}) {
  const cols = headers.length || 1;
  const headerCells = headers
    .map((name) => `<td style="${FORM_LABEL}">${escapeFormText(name)}</td>`)
    .join('');
  const body = Array.from({ length: Math.max(1, dataRows) }, () => `
<tr>
${headers.map(() => `<td style="${FORM_CELL}min-height:${minRowHeight}px;vertical-align:top;">&nbsp;</td>`).join('')}
</tr>`).join('');

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="column-table">
<colgroup>
${Array.from({ length: cols }, () => '<col />').join('')}
</colgroup>
<tbody>
<tr>${headerCells}</tr>
${body}
</tbody>
</table>
`.trim();
}

/**
 * 구분/내용 2열 + 내용칸 안 중첩 표 틀 (향후 개선계획 표 등)
 */
export function buildCategoryContentTableHtml({
  rows = 2,
  innerCols = 4,
  innerHeaders = ['구분', '항목1', '항목2', '항목3'],
  showTotalRow = true,
} = {}) {
  const innerHeaderCells = innerHeaders
    .map((h) => `<td style="${FORM_LABEL}font-size:10px;">${escapeFormText(h)}</td>`)
    .join('');
  const innerBody = Array.from({ length: Math.max(1, innerCols > 1 ? 2 : 1) }, () => `
<tr>
${innerHeaders.map(() => `<td style="${FORM_CELL}min-height:28px;font-size:10px;">&nbsp;</td>`).join('')}
</tr>`).join('');
  const totalRow = showTotalRow
    ? `
<tr>
<td style="${FORM_LABEL}font-size:10px;">합계</td>
${innerHeaders.slice(1).map(() => `<td style="${FORM_CELL}font-size:10px;">&nbsp;</td>`).join('')}
</tr>`
    : '';

  const innerTable = `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;">
<tbody>
<tr>${innerHeaderCells}</tr>
${innerBody}
${totalRow}
</tbody>
</table>`;

  const outerRows = Array.from({ length: Math.max(1, rows) }, (_, index) => {
    if (index === 0) {
      return `
<tr>
<td style="${FORM_LABEL}width:14%;">구분</td>
<td style="${FORM_CELL}vertical-align:top;padding:4px;">${innerTable}</td>
</tr>`;
    }
    return `
<tr>
<td style="${FORM_LABEL}">&nbsp;</td>
<td style="${FORM_CELL}min-height:40px;">&nbsp;</td>
</tr>`;
  }).join('');

  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;table-layout:fixed;margin:6px 0;" data-form-snippet="category-content">
<colgroup><col style="width:14%" /><col /></colgroup>
<tbody>
${outerRows}
</tbody>
</table>
`.trim();
}

/** 대각선 셀 (결재란 병합 표시 등) — 삽입 후 셀 병합은 에디터에서 조정 */
export function buildDiagonalCellSampleHtml() {
  return `
<table style="width:100%;border-collapse:collapse;border:1px solid #000;margin:6px 0;" data-form-snippet="diagonal-cell">
<tbody>
<tr>
<td style="${FORM_LABEL}width:30%;">예시</td>
<td class="pol-form-cell-diagonal" style="${FORM_CELL_DIAGONAL}width:70%;min-height:48px;">&nbsp;</td>
</tr>
</tbody>
</table>
`.trim();
}
