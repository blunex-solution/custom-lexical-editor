/**
 * 미리보기 — export HTML을 Lexical 재파싱 없이 동일 캔버스에 렌더
 */
import {
  isMetaApprovalSplitTable,
  isTextTableLayoutContainer,
} from './LayoutBlockUtils';
import { syncAllLogoTitleHeaderLayouts } from './LogoTitleHeaderLayout';
import {
  applySplitRatioToDom,
  isSplittableLayoutTarget,
  readSplitRatio,
} from './LayoutSplitActions';

function hydrateLayoutSplits(root) {
  const seen = new Set();

  root.querySelectorAll('[data-layout-split]').forEach((el) => {
    if (!(el instanceof HTMLElement) || seen.has(el)) {
      return;
    }
    if (!isSplittableLayoutTarget(el)) {
      return;
    }
    seen.add(el);
    applySplitRatioToDom(el, readSplitRatio(el));
  });

  root.querySelectorAll('[data-pol-layout-block]').forEach((el) => {
    if (!(el instanceof HTMLElement) || seen.has(el)) {
      return;
    }
    if (!isTextTableLayoutContainer(el) && !isSplittableLayoutTarget(el)) {
      return;
    }
    seen.add(el);
    applySplitRatioToDom(el, readSplitRatio(el));
  });

  root.querySelectorAll('[data-form-snippet="meta-approval-split"]').forEach((el) => {
    if (!(el instanceof HTMLElement) || seen.has(el)) {
      return;
    }
    if (!isMetaApprovalSplitTable(el)) {
      return;
    }
    seen.add(el);
    applySplitRatioToDom(el, readSplitRatio(el));
  });
}

/** export HTML 미리보기 DOM — 레이아웃·로고 그리드 등 편집기와 동일하게 보정 */
export function hydratePreviewDocumentDom(root) {
  if (!(root instanceof HTMLElement)) {
    return;
  }

  syncAllLogoTitleHeaderLayouts(root);
  hydrateLayoutSplits(root);
}
