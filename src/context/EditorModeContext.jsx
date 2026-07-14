import { createContext, useContext } from 'react';

/** @typedef {'design' | 'draft' | 'templatePreview'} PolEditorMode */

export const EditorModeContext = createContext(
  /** @type {PolEditorMode} */ ('design'),
);

export function usePolEditorMode() {
  return useContext(EditorModeContext);
}

export function usePolDraftMode() {
  const mode = usePolEditorMode();
  return mode === 'draft' || mode === 'templatePreview';
}

/** 양식 미리보기 — 결재선 열 수는 design과 동일(maxApprovers), 입력은 draft와 동일 */
export function usePolTemplatePreviewMode() {
  return usePolEditorMode() === 'templatePreview';
}

/** 결재선 행·열 크기 — 양식 편집 시 저장된 크기를 기안·미리보기에서도 동일 적용 */
export function useApprovalLineDesignSizing() {
  const mode = usePolEditorMode();
  return mode === 'design' || mode === 'templatePreview' || mode === 'draft';
}
