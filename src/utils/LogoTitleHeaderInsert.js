/**
 * 양식 상단 — 로고(이미지) + 가운데 제목 (업무 처리 요청서 형)
 */
import { $insertNodeToNearestRoot } from '@lexical/utils';
import {
  $createParagraphNode,
  $createTextNode,
} from 'lexical';

import { $createLayoutContainerNode } from '../nodes/LayoutContainerNode';
import { $createLayoutItemNode } from '../nodes/LayoutItemNode';
import { $createInlineImageNode } from '../nodes/InlineImageNode';
import { getImageFileReadErrorMessage, isValidImageSrc, readImageFileAsDataUrl } from './LexicalInsertExtras';
import {
  buildLogoTitleGridTemplate,
  LOGO_TITLE_LAYOUT_KIND,
  syncLogoTitleHeaderLayoutDom,
} from './LogoTitleHeaderLayout';

const LAYOUT_KIND = LOGO_TITLE_LAYOUT_KIND;
const DEFAULT_LOGO_PLACEHOLDER = '⌐SEOWON';

function markLogoTitleLayoutDom(editor) {
  const root = editor.getRootElement();
  if (!root) return;
  const containers = root.querySelectorAll('[data-lexical-layout-container="true"]');
  const last = containers[containers.length - 1];
  if (last instanceof HTMLElement) {
    last.setAttribute('data-pol-layout', LAYOUT_KIND);
    last.setAttribute('data-pol-form-block', LAYOUT_KIND);
    last.setAttribute('data-form-snippet', LAYOUT_KIND);
  }
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {{ title?: string, logoSrc?: string | null, logoWidth?: number, logoHeight?: number }} [options]
 */
export function insertLogoTitleHeader(
  editor,
  {
    title = '업무 처리 요청서',
    logoSrc = null,
    logoWidth = 88,
    logoHeight = 40,
  } = {},
) {
  const normalizedTitle = String(title || '양식 제목').trim() || '양식 제목';

  const initialSide = logoSrc ? logoWidth + 4 : 96;

  editor.update(() => {
    const container = $createLayoutContainerNode(
      buildLogoTitleGridTemplate(initialSide),
    );

    const logoItem = $createLayoutItemNode();
    const logoPara = $createParagraphNode();
    if (logoSrc && isValidImageSrc(logoSrc)) {
      logoPara.append(
        $createInlineImageNode({
          src: logoSrc,
          altText: '로고',
          width: logoWidth,
          height: logoHeight,
          align: 'left',
        }),
      );
    } else {
      const placeholder = $createTextNode(DEFAULT_LOGO_PLACEHOLDER);
      placeholder.setStyle(
        'font-size:18px;font-weight:bold;color:#e85d04;letter-spacing:-0.02em;',
      );
      logoPara.append(placeholder);
    }
    logoItem.append(logoPara);

    const titleItem = $createLayoutItemNode();
    const titlePara = $createParagraphNode();
    titlePara.setFormat('center');
    const titleText = $createTextNode(normalizedTitle);
    titleText.setStyle(
      'font-size:20px;font-weight:bold;letter-spacing:0.08em;border-bottom:3px double #000;padding-bottom:4px;',
    );
    titlePara.append(titleText);
    titleItem.append(titlePara);

    const spacerItem = $createLayoutItemNode();
    spacerItem.append($createParagraphNode());

    container.append(logoItem, titleItem, spacerItem);
    $insertNodeToNearestRoot(container);
    titleText.select(0, normalizedTitle.length);
  });

  queueMicrotask(() => {
    markLogoTitleLayoutDom(editor);
    const root = editor.getRootElement();
    const container = root?.querySelector(
      `[data-pol-layout="${LAYOUT_KIND}"]:last-of-type`,
    );
    if (container instanceof HTMLElement) {
      syncLogoTitleHeaderLayoutDom(container);
    }
  });

  return true;
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {string} title
 */
export function pickLogoAndInsertLogoTitleHeader(editor, title) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*,.png,.jpg,.jpeg,.gif,.webp,.svg,.bmp,.ico,.heic,.heif,.avif';
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) {
      insertLogoTitleHeader(editor, { title });
      return;
    }
    readImageFileAsDataUrl(file)
      .then((logoSrc) => {
        insertLogoTitleHeader(editor, { title, logoSrc });
      })
      .catch((error) => {
        window.alert(getImageFileReadErrorMessage(error));
        insertLogoTitleHeader(editor, { title });
      });
  };
  input.click();
  return true;
}

/** @param {import('lexical').LexicalEditor} editor */
export function promptInsertLogoTitleHeader(editor) {
  const title = window.prompt('양식 제목', '업무 처리 요청서');
  if (title === null) return false;

  const normalized = title.trim() || '양식 제목';
  const useLogo = window.confirm(
    '로고 이미지를 지금 선택하시겠습니까?\n\n확인 → 이미지 파일 선택\n취소 → 텍스트 플레이스홀더(나중에 이미지로 교체 가능)',
  );

  if (useLogo) {
    return pickLogoAndInsertLogoTitleHeader(editor, normalized);
  }
  return insertLogoTitleHeader(editor, { title: normalized });
}
