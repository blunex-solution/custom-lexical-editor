/**
 * Lexical 편집 화면 DOM 스냅샷 — export HTML 없이 편집기와 동일하게 표시
 */
import { useLayoutEffect, useRef } from 'react';

import {
  A4_PAGE_LAYOUT,
  getPageLayoutCssVars,
} from '../utils/PageLayoutConfig';

const PAGE_LAYOUT_CLASS = [
  'pol-lex-page-layout',
  'pol-lex-page-layout--a4',
  'pol-lex-page-orientation--portrait',
].join(' ');

export default function HtmlPreviewCanvas({ snapshot }) {
  const canvasHostRef = useRef(null);
  const pageLayoutStyle = getPageLayoutCssVars(
    A4_PAGE_LAYOUT.pageSizeId,
    A4_PAGE_LAYOUT.orientation,
  );

  useLayoutEffect(() => {
    const host = canvasHostRef.current;
    if (!host || !snapshot?.canvasHtml) {
      return;
    }

    host.innerHTML = snapshot.canvasHtml;
    host.className =
      snapshot.canvasClassName || 'pol-lex-page-canvas pol-lex-page-canvas--paginated';

    if (snapshot.canvasStyle) {
      host.setAttribute('style', snapshot.canvasStyle);
    } else {
      host.removeAttribute('style');
    }
  }, [snapshot]);

  if (!snapshot?.canvasHtml) {
    return (
      <div className="pol-lexical-editor-root pol-lexical-editor-root--live-preview flex h-full min-h-0 items-center justify-center text-sm text-on-surface-variant">
        미리볼 내용이 없습니다.
      </div>
    );
  }

  return (
    <div className="pol-lexical-editor-root pol-lexical-editor-root--live-preview h-full min-h-0">
      <div
        className={`pol-lexical-inner ${PAGE_LAYOUT_CLASS} h-full min-h-0`}
        style={pageLayoutStyle}
      >
        <div className="pol-lex-page-fit-host">
          <div className="pol-lex-page-fit-scaler">
            <div ref={canvasHostRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
