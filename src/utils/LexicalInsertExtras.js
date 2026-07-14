/**
 * 툴바 삽입 메뉴·드래그 블록 피커에서 쓰는 Excalidraw / 날짜 삽입 헬퍼
 * (Lexical Playground 전용 Decorator 노드 대신 HTML·문단으로 삽입)
 */
import { $generateNodesFromDOM } from '@lexical/html';
import { formatUrl } from '@lexical/link';
import { $wrapNodeInElement } from '@lexical/utils';
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $insertNodes,
  $isRangeSelection,
  $isRootOrShadowRoot,
} from 'lexical';

import { $createExcalidrawNode } from '../nodes/ExcalidrawNode';
import { $createInlineImageNode } from '../nodes/InlineImageNode';
import {
  $normalizeTableCellParagraphs,
  scheduleFitInlineImageToTableCell,
  scheduleNormalizeTableCellParagraphs,
} from './TableImageFit';
import { $getTableCellNodeFromLexicalNode } from '@lexical/table';
import { $setTableRowHeightForCell, MIN_ROW_HEIGHT } from './TableCellWidth';

const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024;

const IMAGE_EXTENSION_MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  heic: 'image/heic',
  heics: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
  tif: 'image/tiff',
  tiff: 'image/tiff',
};

const NON_STANDARD_IMAGE_TYPES = {
  'application/png': 'image/png',
  'application/x-png': 'image/png',
  'application/jpg': 'image/jpeg',
  'application/jpeg': 'image/jpeg',
  'application/pjpeg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/x-png': 'image/png',
  'image/x-icon': 'image/x-icon',
  'image/vnd.microsoft.icon': 'image/x-icon',
};

const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

/** 파일 헤더 바이트로 이미지 MIME 추론 (확장자·type 없을 때) */
function sniffImageMimeFromBytes(bytes) {
  if (!bytes || bytes.length < 3) {
    return '';
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (HEIC_BRANDS.has(brand)) {
      return 'image/heic';
    }
    if (brand === 'avif') {
      return 'image/avif';
    }
  }
  if (
    (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
    (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
  ) {
    return 'image/tiff';
  }
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, Math.min(bytes.length, 256)));
  const trimmed = text.trimStart();
  if (trimmed.startsWith('<svg') || (trimmed.startsWith('<?xml') && trimmed.includes('<svg'))) {
    return 'image/svg+xml';
  }
  return '';
}

function extractDataUrlBase64(dataUrl) {
  if (typeof dataUrl !== 'string') {
    return '';
  }
  const comma = dataUrl.indexOf(',');
  if (comma < 0) {
    return '';
  }
  const header = dataUrl.slice(0, comma);
  if (!header.startsWith('data:') || !header.includes('base64')) {
    return '';
  }
  return dataUrl.slice(comma + 1);
}

function extractDataUrlMime(dataUrl) {
  if (typeof dataUrl !== 'string') {
    return '';
  }
  const match = /^data:([^,]+),/i.exec(dataUrl);
  if (!match) {
    return '';
  }
  const mimePart = match[1]
    .split(';')
    .map((part) => part.trim().toLowerCase())
    .find((part) => part.includes('/'));
  return mimePart || '';
}

function sniffImageMimeFromDataUrl(dataUrl) {
  const headerMime = extractDataUrlMime(dataUrl);
  if (headerMime.startsWith('image/')) {
    return headerMime;
  }

  const base64 = extractDataUrlBase64(dataUrl);
  if (!base64) {
    return '';
  }
  try {
    const binary = atob(base64.slice(0, 64));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return sniffImageMimeFromBytes(bytes);
  } catch {
    return '';
  }
}

function resolveRasterOutputMime(preferredMime) {
  if (
    preferredMime === 'image/jpeg' ||
    preferredMime === 'image/jpg' ||
    preferredMime === 'image/pjpeg'
  ) {
    return 'image/jpeg';
  }
  return 'image/png';
}

function rasterizeImageSource(source, preferredMime) {
  const width = source.width || source.naturalWidth;
  const height = source.height || source.naturalHeight;
  if (!width || !height) {
    throw new Error('not-image');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('read-failed');
  }
  ctx.drawImage(source, 0, 0, width, height);
  if (typeof source.close === 'function') {
    source.close();
  }

  const outputMime = resolveRasterOutputMime(preferredMime);
  if (outputMime === 'image/jpeg') {
    return canvas.toDataURL('image/jpeg', 0.92);
  }
  return canvas.toDataURL('image/png');
}

function decodeImageFileWithImageElement(file, preferredMime) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        resolve(rasterizeImageSource(img, preferredMime));
      } catch (error) {
        reject(error);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('not-image'));
    };
    img.src = url;
  });
}

function decodeImageFileWithCanvas(file, preferredMime) {
  if (preferredMime === 'image/svg+xml') {
    return Promise.reject(new Error('svg-use-reader'));
  }

  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file)
      .then((bitmap) => rasterizeImageSource(bitmap, preferredMime))
      .catch(() => decodeImageFileWithImageElement(file, preferredMime));
  }

  return decodeImageFileWithImageElement(file, preferredMime);
}

function readImageFileWithFileReader(file, preferredMime) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('read-failed'));
        return;
      }

      const mime =
        preferredMime ||
        extractDataUrlMime(reader.result) ||
        sniffImageMimeFromDataUrl(reader.result);
      if (!mime) {
        const error = new Error('not-image');
        error.fileName = file.name;
        reject(error);
        return;
      }
      resolve(normalizeImageDataUrl(reader.result, mime));
    };
    reader.onerror = () => reject(new Error('read-failed'));
    reader.readAsDataURL(file);
  });
}

function getFileExtension(file) {
  const name = String(file?.name || '').trim();
  const dot = name.lastIndexOf('.');
  if (dot < 0 || dot === name.length - 1) {
    return '';
  }
  return name.slice(dot + 1).toLowerCase();
}

const RASTER_FILE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'jfif',
  'gif',
  'webp',
  'bmp',
  'avif',
]);

/** macOS 등에서 MIME이 비어 있을 때 확장자로 이미지 타입 추론 */
export function inferImageMimeType(file) {
  const rawType = (file?.type || '').toLowerCase().split(';')[0].trim();
  if (rawType.startsWith('image/')) {
    return rawType;
  }
  if (NON_STANDARD_IMAGE_TYPES[rawType]) {
    return NON_STANDARD_IMAGE_TYPES[rawType];
  }
  const ext = getFileExtension(file);
  return ext ? IMAGE_EXTENSION_MIME[ext] || '' : '';
}

export function isAcceptedImageFile(file) {
  return !!(file && file.size > 0);
}

export function getImageFileReadErrorMessage(error) {
  const code = error?.message || '';
  const fileName = error?.fileName ? ` (${error.fileName})` : '';
  if (code === 'too-large') {
    const maxMb = error.maxBytes
      ? (error.maxBytes / (1024 * 1024)).toFixed(0)
      : '15';
    const sizeMb = error.fileSize
      ? (error.fileSize / (1024 * 1024)).toFixed(1)
      : '';
    const sizeHint = sizeMb ? ` (선택한 파일: ${sizeMb}MB)` : '';
    return `이미지는 ${maxMb}MB 이하만 첨부할 수 있습니다.${sizeHint}`;
  }
  if (code === 'read-failed') {
    return `이미지 파일을 읽지 못했습니다${fileName}. 다른 파일로 다시 시도해 주세요.`;
  }
  if (code === 'empty-file') {
    return '파일 크기가 비어 있습니다. iCloud 등에서 파일을 먼저 다운로드한 뒤 다시 시도해 주세요.';
  }
  if (code === 'unsupported-heic') {
    return 'HEIC 형식은 이 브라우저에서 지원되지 않습니다. PNG 또는 JPEG로 변환해 주세요.';
  }
  return `이미지 파일을 인식하지 못했습니다${fileName}. PNG, JPEG, GIF, WebP, SVG 파일인지 확인해 주세요.`;
}

function normalizeImageDataUrl(dataUrl, mime) {
  if (typeof dataUrl !== 'string') {
    return '';
  }
  if (dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  const base64 = extractDataUrlBase64(dataUrl);
  if (!base64) {
    return dataUrl;
  }
  return `data:${mime};base64,${base64}`;
}

export function readImageFileAsDataUrl(
  file,
  maxBytes = MAX_IMAGE_FILE_BYTES,
) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('not-image'));
      return;
    }
    if (!file.size) {
      reject(new Error('empty-file'));
      return;
    }
    if (file.size > maxBytes) {
      const error = new Error('too-large');
      error.fileName = file.name;
      error.fileSize = file.size;
      error.maxBytes = maxBytes;
      reject(error);
      return;
    }

    const preferredMime = inferImageMimeType(file);
    const ext = getFileExtension(file);
    const tryFileReader = () => {
      readImageFileWithFileReader(file, preferredMime).then(resolve).catch((error) => {
        if (!error.fileName && file.name) {
          error.fileName = file.name;
        }
        reject(error);
      });
    };

    if (preferredMime === 'image/svg+xml' || RASTER_FILE_EXTENSIONS.has(ext)) {
      tryFileReader();
      return;
    }

    decodeImageFileWithCanvas(file, preferredMime)
      .then(resolve)
      .catch(() => {
        tryFileReader();
      });
  });
}

function escapeHtmlAttr(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatKoreanDateLong(d) {
  try {
    return d.toLocaleDateString('ko-KR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** @param {import('lexical').LexicalEditor} editor */
export function insertDateParagraph(editor, date) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const iso = d.toISOString().slice(0, 10);
  const label = formatKoreanDateLong(d);
  editor.update(() => {
    const sel = $getSelection();
    const p = $createParagraphNode();
    p.append($createTextNode(`📅 ${label} (${iso})`));
    if ($isRangeSelection(sel)) {
      sel.insertNodes([p]);
    } else {
      const root = $getRoot();
      root.selectEnd();
      const s2 = $getSelection();
      if ($isRangeSelection(s2)) {
        s2.insertNodes([p]);
      } else {
        root.append(p);
      }
    }
  });
}

export function addDays(base, deltaDays) {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + deltaDays);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** excalidraw.com 만 허용 (임의 iframe XSS 방지) */
export function isSafeExcalidrawUrl(raw) {
  try {
    const u = new URL(String(raw).trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.replace(/^www\./, '').toLowerCase();
    return h === 'excalidraw.com' || h.endsWith('.excalidraw.com');
  } catch {
    return false;
  }
}

function insertHtmlAtSelection(editor, html) {
  editor.update(() => {
    const sel = $getSelection();
    const parser = new DOMParser();
    const tryNodes = (htmlString) => {
      const dom = parser.parseFromString(`<div id="pol-lex-wrap">${htmlString}</div>`, 'text/html');
      const wrap = dom.getElementById('pol-lex-wrap');
      if (!wrap) return [];
      const nodes = $generateNodesFromDOM(editor, wrap);
      return nodes && nodes.length ? nodes : [];
    };
    let nodes = tryNodes(html);
    if (!nodes.length) return;
    if ($isRangeSelection(sel)) {
      sel.insertNodes(nodes);
    } else {
      const root = $getRoot();
      root.selectEnd();
      const s2 = $getSelection();
      if ($isRangeSelection(s2)) {
        s2.insertNodes(nodes);
      } else {
        nodes.forEach((n) => root.append(n));
      }
    }
  });
}

function insertHtmlFragment(editor, htmlString) {
  editor.update(() => {
    const sel = $getSelection();
    const parser = new DOMParser();
    const dom = parser.parseFromString(htmlString, 'text/html');
    const nodes = $generateNodesFromDOM(editor, dom);
    if (!nodes.length) return;
    if ($isRangeSelection(sel)) {
      sel.insertNodes(nodes);
      return;
    }
    const root = $getRoot();
    root.selectEnd();
    const s2 = $getSelection();
    if ($isRangeSelection(s2)) {
      s2.insertNodes(nodes);
    } else {
      nodes.forEach((n) => root.append(n));
    }
  });
}

export function promptInsertYouTubeLink(editor) {
  const url = window.prompt('YouTube 주소', 'https://www.youtube.com/watch?v=');
  if (url === null) return;
  const u = url.trim();
  if (!u) return;
  const href = formatUrl(u);
  const html = `<p><a href="${escapeHtmlAttr(href)}">YouTube 링크</a></p>`;
  insertHtmlFragment(editor, html);
}

const IMAGE_FILE_ACCEPT =
  'image/*,.png,.jpg,.jpeg,.gif,.webp,.svg,.bmp,.ico,.heic,.heif,.avif';

let persistentImageFileInput = null;

function getPersistentImageFileInput() {
  if (persistentImageFileInput?.isConnected) {
    return persistentImageFileInput;
  }
  const input = document.createElement('input');
  input.type = 'file';
  input.style.cssText =
    'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
  document.body.appendChild(input);
  persistentImageFileInput = input;
  return input;
}

/** 사용자 클릭 직후 동기 호출 — 브라우저 파일 선택창 */
export function openImageFilePicker({ accept = IMAGE_FILE_ACCEPT, onFile }) {
  if (typeof onFile !== 'function') {
    return false;
  }

  const input = getPersistentImageFileInput();
  input.accept = accept;
  input.value = '';

  const handleChange = () => {
    input.removeEventListener('change', handleChange);
    const file = input.files?.[0];
    input.value = '';
    if (file) {
      onFile(file);
    }
  };

  input.addEventListener('change', handleChange);

  if (typeof input.showPicker === 'function') {
    try {
      input.showPicker();
      return true;
    } catch {
      // showPicker 실패 시 click 폴백
    }
  }

  input.click();
  return true;
}

export function isValidImageSrc(src) {
  if (!src || typeof src !== 'string') return false;
  if (src.startsWith('data:image/')) return true;
  try {
    const u = new URL(src);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** 본문·표 셀 등 현재 커서 위치에 이미지 삽입 */
export function insertInlineImage(editor, { src, altText = '' }) {
  if (!isValidImageSrc(src)) {
    window.alert('올바른 이미지 URL 또는 파일을 사용해 주세요.');
    return false;
  }
  const wasEditable = editor.isEditable();
  if (!wasEditable) {
    editor.setEditable(true);
  }

  let imageKey;
  let tableCellKey;
  let freezeRowHeight = 0;
  try {
    editor.update(() => {
      const imageNode = $createInlineImageNode({ src, altText });
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        selection.insertNodes([imageNode]);
      } else {
        const p = $createParagraphNode();
        p.append(imageNode);
        $insertNodes([p]);
      }
      imageKey = imageNode.getKey();
      const cell = $getTableCellNodeFromLexicalNode(imageNode);
      if (cell) {
        $normalizeTableCellParagraphs(cell);
        tableCellKey = cell.getKey();
        const cellDom = editor.getElementByKey(tableCellKey);
        if (cellDom instanceof HTMLElement) {
          const tr = cellDom.closest('tr');
          const fromAttr = parseFloat(tr?.getAttribute('data-pol-row-height') || '');
          const fromStyle = parseFloat(tr?.style?.height || '');
          if (Number.isFinite(fromAttr) && fromAttr > 0) {
            freezeRowHeight = fromAttr;
          } else if (Number.isFinite(fromStyle) && fromStyle > 0) {
            freezeRowHeight = fromStyle;
          } else {
            freezeRowHeight =
              tr instanceof HTMLElement
                ? Math.round(tr.getBoundingClientRect().height)
                : Math.round(cellDom.getBoundingClientRect().height);
          }
          if (freezeRowHeight >= MIN_ROW_HEIGHT) {
            $setTableRowHeightForCell(cell, freezeRowHeight, editor);
          }
        }
      }
    });
  } finally {
    if (!wasEditable) {
      editor.setEditable(false);
    }
  }
  if (tableCellKey) {
    scheduleNormalizeTableCellParagraphs(editor, tableCellKey);
  }
  if (imageKey) {
    scheduleFitInlineImageToTableCell(editor, imageKey, { force: true });
  }
  return true;
}

export function promptInsertImageFromUrl(editor) {
  const url = window.prompt('이미지 URL (https://…)', 'https://');
  if (url === null) return;
  const u = url.trim();
  if (!u) return;
  insertInlineImage(editor, { src: u, altText: '' });
}

export function pickInsertImageFromFile(editor) {
  openImageFilePicker({
    onFile(file) {
      readImageFileAsDataUrl(file)
        .then((src) => {
          insertInlineImage(editor, { src, altText: file.name });
        })
        .catch((error) => {
          window.alert(getImageFileReadErrorMessage(error));
        });
    },
  });
}

/** Playground Save 후 ExcalidrawNode(JSON) 삽입 */
export function insertExcalidrawNode(editor, { elements, appState, files }) {
  const hasContent =
    (elements && elements.some((el) => !el.isDeleted)) ||
    Object.keys(files || {}).length > 0;
  if (!hasContent) return;

  const data = JSON.stringify({
    elements: elements || [],
    appState: appState || {},
    files: files || {},
  });

  editor.update(() => {
    const excalidrawNode = $createExcalidrawNode(data);
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      selection.insertNodes([excalidrawNode]);
    } else {
      $insertNodes([excalidrawNode]);
    }
    if ($isRootOrShadowRoot(excalidrawNode.getParentOrThrow())) {
      $wrapNodeInElement(excalidrawNode, $createParagraphNode).selectEnd();
    }
  });
}

/**
 * iframe + 링크 삽입 (외부 보드 링크용 — 모달 그리기와 별개)
 * @param {import('lexical').LexicalEditor} editor
 * @param {string | null | undefined} shareUrl 비우면 기본 https://excalidraw.com/
 */
export function insertExcalidrawEmbed(editor, shareUrl) {
  const url = (shareUrl && String(shareUrl).trim()) || 'https://excalidraw.com/';
  if (!isSafeExcalidrawUrl(url)) {
    window.alert('Excalidraw 주소는 https://excalidraw.com/ 도메인만 사용할 수 있습니다.');
    return;
  }
  const safe = escapeHtmlAttr(url);
  const htmlIframe = `<div class="pol-lex-excal-block"><p class="pol-lex-excal-toolbar"><a href="${safe}" target="_blank" rel="noopener noreferrer">Excalidraw 전체 화면</a></p><iframe class="pol-lex-excal-iframe" src="${safe}" title="Excalidraw" width="100%" height="480" style="border:1px solid #ccc;border-radius:8px;max-width:100%" referrerpolicy="no-referrer-when-downgrade" loading="lazy"></iframe></div>`;
  const htmlLink = `<p class="pol-lex-excal-fallback">✏️ <a href="${safe}" target="_blank" rel="noopener noreferrer">Excalidraw 보드 열기</a></p>`;

  editor.update(() => {
    const sel = $getSelection();
    const parser = new DOMParser();
    const tryNodes = (html) => {
      const dom = parser.parseFromString(`<div id="pol-lex-wrap">${html}</div>`, 'text/html');
      const wrap = dom.getElementById('pol-lex-wrap');
      if (!wrap) return [];
      const nodes = $generateNodesFromDOM(editor, wrap);
      return nodes && nodes.length ? nodes : [];
    };
    let nodes = tryNodes(htmlIframe);
    if (!nodes.length) {
      nodes = tryNodes(htmlLink);
    }
    if (!nodes.length) {
      const p = $createParagraphNode();
      p.append($createTextNode(`✏️ Excalidraw: ${url}`));
      nodes = [p];
    }
    if ($isRangeSelection(sel)) {
      sel.insertNodes(nodes);
    } else {
      const root = $getRoot();
      root.selectEnd();
      const s2 = $getSelection();
      if ($isRangeSelection(s2)) {
        s2.insertNodes(nodes);
      } else {
        nodes.forEach((n) => root.append(n));
      }
    }
  });
}

/**
 * YYYY-MM-DD 문자열 → Date (현지 자정)
 * @param {string} ymd
 */
export function parseYmdLocal(ymd) {
  const m = String(ymd).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10) - 1;
  const day = parseInt(m[3], 10);
  const d = new Date(y, mo, day);
  if (d.getFullYear() !== y || d.getMonth() !== mo || d.getDate() !== day) return null;
  return d;
}
