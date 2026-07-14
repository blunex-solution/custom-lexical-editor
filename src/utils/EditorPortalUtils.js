/**
 * 표 UI(이동·리사이즈)를 A4 캔버스 안에 그리기 위한 좌표 변환
 */

/** .pol-lex-page-fit-scaler 의 zoom/transform 배율 (클릭·포털 좌표 보정용) */
export function getPageFitScale(portalEl) {
  if (!(portalEl instanceof HTMLElement)) return 1;
  const scaler = portalEl.closest('.pol-lex-page-fit-scaler');
  if (!scaler) return 1;

  const style = getComputedStyle(scaler);
  const zoom = parseFloat(style.zoom);
  if (Number.isFinite(zoom) && zoom > 0) {
    return zoom;
  }

  const { transform } = style;
  if (transform && transform !== 'none') {
    const matrix = transform.match(/matrix\(([^)]+)\)/);
    if (matrix) {
      const a = parseFloat(matrix[1].split(',')[0].trim());
      if (Number.isFinite(a) && a > 0) {
        return a;
      }
    }
  }

  return 1;
}

export function getEditorPageCanvas(editor) {
  const root = editor.getRootElement();
  const canvas = root?.closest('.pol-lex-page-canvas');
  return canvas instanceof HTMLElement ? canvas : null;
}

export function getEditorPortalContainer(editor) {
  return getEditorPageCanvas(editor) || document.body;
}

export function isPageCanvasPortal(portalEl) {
  return (
    portalEl instanceof HTMLElement &&
    portalEl.classList.contains('pol-lex-page-canvas')
  );
}

/** getBoundingClientRect → 포털(캔버스) 기준 local 좌표 */
export function documentRectToPortalLocal(domRect, portalEl) {
  if (!(portalEl instanceof HTMLElement) || portalEl === document.body) {
    return {
      top: domRect.top + window.scrollY,
      left: domRect.left + window.scrollX,
      width: domRect.width,
      height: domRect.height,
    };
  }

  const portalRect = portalEl.getBoundingClientRect();
  const scale = getPageFitScale(portalEl);
  return {
    top: (domRect.top - portalRect.top + portalEl.scrollTop) / scale,
    left: (domRect.left - portalRect.left + portalEl.scrollLeft) / scale,
    width: domRect.width / scale,
    height: domRect.height / scale,
  };
}

/** local rect를 포털 가시 영역(최대 2쪽 높이 포함) 안으로 자름 */
export function clipRectToPortal(localRect, portalEl) {
  if (!(portalEl instanceof HTMLElement) || portalEl === document.body) {
    return localRect;
  }

  const portalW = portalEl.clientWidth;
  const portalH = portalEl.clientHeight;
  const { top, left, width, height } = localRect;

  const clipLeft = Math.max(0, left);
  const clipTop = Math.max(0, top);
  const clipRight = Math.min(portalW, left + width);
  const clipBottom = Math.min(portalH, top + height);

  return {
    top: clipTop,
    left: clipLeft,
    width: Math.max(0, clipRight - clipLeft),
    height: Math.max(0, clipBottom - clipTop),
  };
}

export function measureBlockDomInPortal(blockDom, portalEl) {
  if (!(blockDom instanceof HTMLElement)) return null;
  const local = documentRectToPortalLocal(
    blockDom.getBoundingClientRect(),
    portalEl,
  );
  const clipped = clipRectToPortal(local, portalEl);
  if (clipped.width < 4 || clipped.height < 4) {
    return null;
  }
  return clipped;
}

/** 삭제·이동 UI — 클리핑 없이 블록 전체 영역 사용 */
export function measureBlockDomInPortalForOverlay(blockDom, portalEl) {
  if (!(blockDom instanceof HTMLElement)) {
    return null;
  }
  const local = documentRectToPortalLocal(
    blockDom.getBoundingClientRect(),
    portalEl,
  );
  if (local.width < 2 || local.height < 2) {
    return null;
  }
  return local;
}

/** 셀 리사이저 핸들 — 캔버스 밖으로 나가는 구간 제거 */
export function clipResizerZone(portalEl, top, left, width, height) {
  if (!(portalEl instanceof HTMLElement) || portalEl === document.body) {
    return { top, left, width, height };
  }

  const clipped = clipRectToPortal(
    { top, left, width, height },
    portalEl,
  );
  if (clipped.width < 2 || clipped.height < 2) {
    return null;
  }
  return clipped;
}
