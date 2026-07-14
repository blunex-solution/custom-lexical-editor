/**
 * 결재 양식 블록 삽입 (범용 — 삽입 후 표·셀은 에디터에서 자유 편집)
 */
import { $generateNodesFromDOM } from '@lexical/html';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
} from 'lexical';

import { focusEditorIfAppropriate } from './EditorFocus';
import { hydrateFormBlockDomAttributes, markFormBlockDom } from './FormBlockControl';
import {
  buildFormSnippetHtml,
  FORM_SNIPPET_LABELS,
  parseApproversInput,
  parseTableSizeInput,
} from '../templates/formSnippets';

export { FORM_SNIPPET_LABELS, buildFormSnippetHtml, parseApproversInput, parseTableSizeInput };

function parseHtmlToNodes(editor, htmlString) {
  const parser = new DOMParser();
  const dom = parser.parseFromString(
    `<div id="pol-lex-html-wrap">${htmlString}</div>`,
    'text/html'
  );
  const wrap = dom.getElementById('pol-lex-html-wrap');
  if (!wrap) return [];
  return $generateNodesFromDOM(editor, wrap) || [];
}

function insertNodesAtSelection(editor, nodes) {
  if (!nodes.length) return false;
  const sel = $getSelection();
  if ($isRangeSelection(sel)) {
    sel.insertNodes(nodes);
    return true;
  }
  const root = $getRoot();
  root.selectEnd();
  const nextSel = $getSelection();
  if ($isRangeSelection(nextSel)) {
    nextSel.insertNodes(nodes);
    return true;
  }
  nodes.forEach((node) => root.append(node));
  return true;
}

export function insertHtmlAtSelection(editor, html, { formBlockId } = {}) {
  if (!html?.trim()) return false;
  const insertedKeys = [];
  let ok = false;
  editor.update(() => {
    const beforeKeys = new Set($getRoot().getChildrenKeys());
    const nodes = parseHtmlToNodes(editor, html);
    ok = insertNodesAtSelection(editor, nodes);
    if (ok) {
      $getRoot()
        .getChildrenKeys()
        .forEach((key) => {
          if (!beforeKeys.has(key)) {
            insertedKeys.push(key);
          }
        });
    }
  });
  if (ok && formBlockId && insertedKeys.length) {
    queueMicrotask(() => markFormBlockDom(editor, insertedKeys, formBlockId));
  }
  if (ok) {
    focusEditorIfAppropriate(editor);
  }
  return ok;
}

export function setEditorHtml(editor, html) {
  editor.update(() => {
    const root = $getRoot();
    root.clear();
    const trimmed = (html || '').trim();
    if (!trimmed) {
      root.append($createParagraphNode());
      return;
    }
    const nodes = parseHtmlToNodes(editor, trimmed);
    if (nodes.length) {
      nodes.forEach((node) => root.append(node));
    } else {
      root.append($createParagraphNode());
    }
  });
  if ((html || '').trim()) {
    queueMicrotask(() => hydrateFormBlockDomAttributes(editor));
  }
  focusEditorIfAppropriate(editor);
}

export function insertLexicalTable(editor, rows = 4, cols = 4, includeHeaders = false) {
  editor.dispatchCommand(INSERT_TABLE_COMMAND, {
    columns: String(cols),
    rows: String(rows),
    includeHeaders,
  });
  focusEditorIfAppropriate(editor);
  return true;
}

/** @param {keyof typeof FORM_SNIPPET_LABELS} snippetId */
export function insertFormSnippet(editor, snippetId, options = {}) {
  const html = buildFormSnippetHtml(snippetId, options);
  return insertHtmlAtSelection(editor, html, { formBlockId: snippetId });
}

export function promptInsertLexicalTable(editor) {
  const input = window.prompt('표 크기 (행x열, 예: 4x5)', '4x4');
  if (input === null) return false;
  const { rows, cols } = parseTableSizeInput(input);
  return insertLexicalTable(editor, rows, cols, false);
}

export function promptInsertFormTitle(editor) {
  const title = window.prompt('양식 제목', '양식 제목');
  if (title === null) return false;
  return insertFormSnippet(editor, 'title', { title: title.trim() || '양식 제목' });
}

export { promptInsertLogoTitleHeader } from './LogoTitleHeaderInsert';

export function promptInsertLabelRow(editor) {
  const label = window.prompt('라벨 텍스트', '항목');
  if (label === null) return false;
  return insertFormSnippet(editor, 'label-row', { label: label.trim() || '항목' });
}

export function promptInsertVerticalContentBlock(editor) {
  const label = window.prompt('세로 라벨 텍스트', '내용');
  if (label === null) return false;
  const heightInput = window.prompt('본문 최소 높이(px)', '200');
  if (heightInput === null) return false;
  const minHeight = Math.max(60, parseInt(heightInput, 10) || 200);
  return insertFormSnippet(editor, 'vertical-content', {
    label: label.trim() || '내용',
    minHeight,
  });
}

export function promptInsertApprovalLine(editor) {
  const input = window.prompt('결재 단계 (쉼표로 구분)', '기안,검토,승인,전결');
  if (input === null) return false;
  const approvers = parseApproversInput(input);
  return insertFormSnippet(editor, 'approval-line', { approvers, signRowCount: 1 });
}

export function promptInsertDateRow(editor) {
  const left = window.prompt('왼쪽 날짜 라벨', '일자');
  if (left === null) return false;
  const right = window.prompt('오른쪽 날짜 라벨 (비우면 1칸)', '');
  if (right === null) return false;
  return insertFormSnippet(editor, 'date-row', {
    leftLabel: left.trim() || '일자',
    rightLabel: right.trim(),
  });
}

export function promptInsertSignRow(editor) {
  const input = window.prompt('서명/확인 칸 라벨 (쉼표로 구분)', '담당,확인,승인');
  if (input === null) return false;
  const labels = parseApproversInput(input, ['담당', '확인', '승인']);
  return insertFormSnippet(editor, 'sign-row', { labels });
}

export function promptInsertInfoGrid(editor) {
  const rowsInput = window.prompt('정보 행 수', '3');
  if (rowsInput === null) return false;
  const rows = Math.min(20, Math.max(1, parseInt(rowsInput, 10) || 3));
  return insertFormSnippet(editor, 'info-grid', { rows });
}

export function promptInsertContactLine(editor) {
  const text = window.prompt('연락처·내선 문구', '전화 / 팩스 / 담당자');
  if (text === null) return false;
  return insertFormSnippet(editor, 'contact-line', { text: text.trim() });
}

export function promptInsertDocMeta(editor) {
  const input = window.prompt(
    '문서 항목 (쉼표로 구분)',
    '문서번호,수신,참조,협조,발신,제목'
  );
  if (input === null) return false;
  const fields = parseApproversInput(input, [
    '문서번호',
    '수신',
    '참조',
    '협조',
    '발신',
    '제목',
  ]);
  return insertFormSnippet(editor, 'doc-meta', { fields });
}

export function promptInsertApprovalGrid(editor) {
  const colInput = window.prompt(
    '결재 열 (쉼표로 구분)',
    '부서장,이사,본부장,사장'
  );
  if (colInput === null) return false;
  const rowInput = window.prompt(
    '결재 행 (쉼표로 구분)',
    '결재,담당·공람,보존년한'
  );
  if (rowInput === null) return false;
  return insertFormSnippet(editor, 'approval-grid', {
    colLabels: parseApproversInput(colInput, ['부서장', '이사', '본부장', '사장']),
    rowLabels: parseApproversInput(rowInput, ['결재', '담당·공람', '보존년한']),
  });
}

export function promptInsertMetaApprovalSplit(editor) {
  return insertFormSnippet(editor, 'meta-approval-split');
}

export { insertDocMetaWithApprovalLineBlock } from './TableApprovalPairUtils';

export function promptInsertSectionTitle(editor) {
  const number = window.prompt('섹션 번호', '1');
  if (number === null) return false;
  const title = window.prompt('섹션 제목', '개요');
  if (title === null) return false;
  return insertFormSnippet(editor, 'section-title', {
    number: number.trim() || '1',
    title: title.trim() || '개요',
  });
}

export function promptInsertCenterMarker(editor) {
  const text = window.prompt('가운데 문구', '--- 아 래 ---');
  if (text === null) return false;
  return insertFormSnippet(editor, 'center-marker', { text: text.trim() });
}

export function promptInsertColumnTable(editor) {
  const headerInput = window.prompt('열 제목 (쉼표로 구분)', '구분,현황,결과');
  if (headerInput === null) return false;
  const rowsInput = window.prompt('데이터 행 수', '2');
  if (rowsInput === null) return false;
  const headers = parseApproversInput(headerInput, ['구분', '현황', '결과']);
  const dataRows = Math.min(20, Math.max(1, parseInt(rowsInput, 10) || 2));
  return insertFormSnippet(editor, 'column-table', { headers, dataRows });
}

export function promptInsertCategoryContent(editor) {
  const innerInput = window.prompt(
    '중첩 표 열 (쉼표로 구분)',
    '구분,항목1,항목2,항목3'
  );
  if (innerInput === null) return false;
  return insertFormSnippet(editor, 'category-content', {
    innerHeaders: parseApproversInput(innerInput, ['구분', '항목1', '항목2', '항목3']),
  });
}
