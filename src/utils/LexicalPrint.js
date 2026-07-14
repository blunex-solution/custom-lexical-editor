/**
 * Lexical 본문 HTML 인쇄 — Chrome 인쇄 미리보기(용지 + 설정 패널)와 동일한 흐름
 */
import { exportPolHtmlFromEditor } from './TableCellBorder';

import {
  getPageDimensionsMm,
  getPageContentPaddingCss,
  getPrintPageStyleBlock,
  loadStoredPageLayout,
} from './PageLayoutConfig';

const PRINT_BASE_STYLES = `

  * {
    box-sizing: border-box;
  }

  html,
  body {
    margin: 0;
    padding: 0;
  }

  /* 인쇄 대화상자 열리기 전 잠깐 보이는 화면 ≈ Chrome 미리보기 왼쪽 */
  @media screen {
    body {
      background: #525659;
      min-height: 100vh;
      padding: 32px 16px;
    }
    .pol-lex-print-page {
      margin: 0 auto;
      padding: ${getPageContentPaddingCss()};
      background: #fff;
      box-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);
      font-family: 'Malgun Gothic', '맑은 고딕', 'Apple SD Gothic Neo', sans-serif;
      font-size: 15px;
      line-height: 0.8;
      color: #000;
      box-sizing: border-box;
    }
  }

  @media print {
    body {
      background: #fff;
      padding: 0;
    }
    .pol-lex-print-page {
      box-shadow: none;
    }
  }

  .pol-lex-print-page {
    font-family: 'Malgun Gothic', '맑은 고딕', 'Apple SD Gothic Neo', sans-serif;
    font-size: 15px;
    line-height: 0.8;
    color: #000;
    word-wrap: break-word;
    box-sizing: border-box;
  }

  .pol-lex-print-page p {
    margin: 0 0 0.45em;
  }

  .pol-lex-print-page ol,
  .pol-lex-print-page ul {
    margin: 0.35em 0 0.6em;
    padding-left: 1.75em;
  }

  .pol-lex-print-page li {
    margin: 0.2em 0;
  }

  .pol-lex-print-page [data-lexical-layout-container] {
    display: grid;
    gap: 10px;
    margin: 0.5em 0;
    width: 100%;
  }

  .pol-lex-print-page [data-lexical-layout-item] {
    min-width: 0;
  }

  .pol-lex-print-page [data-lexical-table-flex-row] {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 10px;
    margin: 0.5em 0;
    width: 100%;
  }

  .pol-lex-print-page [data-lexical-table-wrap] {
    max-width: 100%;
  }

  .pol-lex-print-page [data-lexical-table-wrap='inline'] {
    display: inline-block;
    vertical-align: top;
    margin: 0 10px 8px 0;
  }

  .pol-lex-print-page [data-lexical-table-wrap='float-left'] {
    float: left;
    margin: 0 12px 8px 0;
    max-width: 48%;
  }

  .pol-lex-print-page [data-lexical-table-wrap='float-right'] {
    float: right;
    margin: 0 0 8px 12px;
    max-width: 48%;
  }

  .pol-lex-print-page .pol-lex-table-scroll-wrapper,
  .pol-lex-print-page [data-lexical-table-wrap]:not([data-lexical-table-wrap='inline']):not(
      [data-lexical-table-wrap='float-left']
    ):not([data-lexical-table-wrap='float-right']) {
    width: max-content;
    max-width: 100%;
  }

  .pol-lex-print-page .pol-lex-table-scroll-wrapper[style*='text-align: center'],
  .pol-lex-print-page .pol-lex-table-scroll-wrapper[style*='text-align:center'],
  .pol-lex-print-page [data-lexical-table-wrap][style*='text-align: center'],
  .pol-lex-print-page [data-lexical-table-wrap][style*='text-align:center'] {
    width: fit-content;
    margin-left: auto;
    margin-right: auto;
  }

  .pol-lex-print-page .pol-lex-table-scroll-wrapper[style*='text-align: center'] > table,
  .pol-lex-print-page .pol-lex-table-scroll-wrapper[style*='text-align:center'] > table,
  .pol-lex-print-page [data-lexical-table-wrap][style*='text-align: center'] table,
  .pol-lex-print-page [data-lexical-table-wrap][style*='text-align:center'] table {
    table-layout: auto;
    width: fit-content;
    max-width: 100%;
  }

  .pol-lex-print-page .pol-lex-table-scroll-wrapper[style*='text-align: right'],
  .pol-lex-print-page .pol-lex-table-scroll-wrapper[style*='text-align:right'],
  .pol-lex-print-page [data-lexical-table-wrap][style*='text-align: right'],
  .pol-lex-print-page [data-lexical-table-wrap][style*='text-align:right'] {
    margin-left: auto;
    margin-right: 0;
  }

  .pol-lex-print-page table {
    width: auto;
    max-width: 100%;
    border-collapse: collapse;
    margin: 0.5em 0;
    page-break-inside: avoid;
  }

  .pol-lex-print-page [data-lexical-layout-item] table,
  .pol-lex-print-page [data-lexical-table-wrap] table {
    width: 100%;
    margin: 0;
  }

  .pol-lex-print-page td table,
  .pol-lex-print-page th table {
    width: 100%;
    max-width: 100%;
    margin: 0.25em 0;
    font-size: 13px;
  }

  .pol-lex-print-page td,
  .pol-lex-print-page th {
    border: 1px solid #333;
    padding: 4px 6px;
    vertical-align: top;
  }

  .pol-lex-print-page img,
  .pol-lex-print-page .pol-lex-image {
    max-width: 100%;
    height: auto;
    page-break-inside: avoid;
  }

  .pol-lex-print-page .pol-lex-image {
    display: block;
    margin-left: auto;
    margin-right: auto;
    line-height: 0;
  }

  .pol-lex-print-page td img,
  .pol-lex-print-page th img,
  .pol-lex-print-page td .pol-lex-image,
  .pol-lex-print-page th .pol-lex-image {
    display: block;
    margin-left: auto;
    margin-right: auto;
    max-width: 100%;
    height: auto;
    object-fit: contain;
  }

  .pol-lex-print-page td:has(img),
  .pol-lex-print-page th:has(img) {
    text-align: center;
    vertical-align: middle;
  }

  .pol-lex-print-page a {
    color: #000;
    text-decoration: underline;
  }

  .pol-lex-print-page hr {
    border: none;
    border-top: 1px solid #ccc;
    margin: 0.75em 0;
  }

  @media print {
    body {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
  }
`;

function mmToPx(mm) {
  return Math.round((mm * 96) / 25.4);
}

function escapeHtmlTitle(title) {
  return String(title)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 인쇄용 HTML 문서를 iframe에 렌더
 */
function mountPrintDocumentIframe(bodyHtml, docTitle, extraStyles = '') {
  const printStyles = buildPrintStyles() + extraStyles;
  const layout = loadStoredPageLayout();
  const dims = getPageDimensionsMm(layout.pageSizeId, layout.orientation);
  const pageWidthMm = dims.widthMm || 210;
  const pageWidthPx = mmToPx(pageWidthMm);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('title', docTitle);
  iframe.style.cssText = [
    'position:fixed',
    'left:0',
    'top:0',
    `width:${pageWidthPx}px`,
    'min-height:1px',
    'border:0',
    'opacity:0',
    'pointer-events:none',
    'z-index:-1',
    'overflow:hidden',
  ].join(';');

  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win.document;

  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtmlTitle(docTitle)}</title>
  <style>${printStyles}</style>
</head>
<body>
  <div class="pol-lex-print-page">${bodyHtml}</div>
</body>
</html>`);
  doc.close();

  return { iframe, win, doc, dims, layout, pageWidthMm, pageWidthPx };
}

async function waitForPrintDocumentReady(doc) {
  await new Promise((resolve) => {
    if (doc.readyState === 'complete') {
      resolve();
      return;
    }
    doc.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
  });
  await waitForImages(doc);
  await new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
  await new Promise((resolve) => {
    setTimeout(resolve, 120);
  });
}

function guessDocumentTitle(html) {
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const strong = doc.querySelector('strong');
    if (strong?.textContent?.trim()) {
      return strong.textContent.trim().slice(0, 80);
    }
    const h1 = doc.querySelector('h1');
    if (h1?.textContent?.trim()) {
      return h1.textContent.trim().slice(0, 80);
    }
  } catch {
    /* ignore */
  }
  return '인쇄';
}

function waitForImages(doc) {
  const images = Array.from(doc.images || []);
  if (!images.length) return Promise.resolve();
  return Promise.all(
    images.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.onload = () => resolve();
          img.onerror = () => resolve();
        })
    )
  );
}

export function buildPrintStyles() {
  const layout = loadStoredPageLayout();
  /* 용지 치수(@page·padding)는 마지막에 두어 PRINT_BASE_STYLES가 덮어쓰지 않게 함 */
  return PRINT_BASE_STYLES + getPrintPageStyleBlock(layout.pageSizeId, layout.orientation);
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {string} [htmlFallback]
 * @returns {{ bodyHtml: string, docTitle: string } | null}
 */
export function resolveLexicalPrintContent(editor, htmlFallback = '') {
  let html = '';
  try {
    html = exportPolHtmlFromEditor(editor);
  } catch {
    html = '';
  }

  const trimmed = (html || '').trim();
  const fallback = (htmlFallback || '').trim();
  const useFallback =
    !trimmed || trimmed === '<p><br></p>' || trimmed === '<p></p>';

  let bodyHtml = trimmed;
  if (useFallback && fallback && !fallback.includes('자사 양식')) {
    bodyHtml = fallback;
  }

  if (!bodyHtml || bodyHtml === '<p><br></p>') {
    return null;
  }

  return {
    bodyHtml,
    docTitle: guessDocumentTitle(bodyHtml),
  };
}

function openPrintPreview(bodyHtml, docTitle) {
  const { iframe, win, doc } = mountPrintDocumentIframe(bodyHtml, docTitle);

  const runPrint = async () => {
    await waitForPrintDocumentReady(doc);
    win.focus();
    win.print();
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  };

  void runPrint();
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {string} [htmlFallback]
 */
export function printLexicalEditorContent(editor, htmlFallback = '') {
  const content = resolveLexicalPrintContent(editor, htmlFallback);
  if (!content) {
    window.alert('인쇄할 내용이 없습니다.');
    return;
  }
  openPrintPreview(content.bodyHtml, content.docTitle);
}
