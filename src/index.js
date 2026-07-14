/**
 * Lexical 모듈 공개 API (전자결재·양식 에디터)
 * — @blunex/custom-lexical-editor 패키지 진입점
 */

/* 메인 에디터 */
export { default as EapprovalLexicalEditor } from './components/EapprovalLexicalEditor';
export { default as LexicalEditor } from './components/LexicalEditor';
export { default as HtmlPreviewCanvas } from './components/HtmlPreviewCanvas';

/* Context */
export {
  ApprovalDraftContext,
  usePolApprovalDraftSteps,
  usePolApprovalDraftValues,
  usePolApprovalDraftValueChange,
} from './context/ApprovalDraftContext';
export {
  EditorModeContext,
  usePolEditorMode,
  usePolDraftMode,
  usePolTemplatePreviewMode,
  useApprovalLineDesignSizing,
} from './context/EditorModeContext';

/* Config */
export {
  createEditorConfig,
  EDITOR_NAMESPACE,
  EDITOR_NODES,
  EDITOR_THEME,
} from './config';

/* Templates / snippets */
export {
  DEFAULT_POLICY_DOCUMENT_HTML,
  buildFormSnippetHtml,
  FORM_SNIPPET_LABELS,
  parseApproversInput,
  parseTableSizeInput,
} from './templates';

/* Form insert helpers */
export {
  insertFormSnippet,
  insertHtmlAtSelection,
  insertLexicalTable,
  promptInsertApprovalGrid,
  promptInsertApprovalLine,
  promptInsertCategoryContent,
  promptInsertCenterMarker,
  promptInsertColumnTable,
  promptInsertContactLine,
  promptInsertDateRow,
  promptInsertDocMeta,
  promptInsertFormTitle,
  promptInsertInfoGrid,
  promptInsertLabelRow,
  promptInsertLexicalTable,
  promptInsertMetaApprovalSplit,
  promptInsertSectionTitle,
  promptInsertSignRow,
  promptInsertVerticalContentBlock,
  setEditorHtml,
} from './utils/FormInsert';

export { printLexicalEditorContent } from './utils/print';
export { A4_PAGE_LAYOUT, getPageLayoutCssVars } from './utils/PageLayoutConfig';

/* 페이지(관리자 속성 패널 등)에서 쓰는 결재선·필드 레이아웃 상수 */
export {
  APPROVAL_LINE_MAX_APPROVERS,
  APPROVAL_LINE_MIN_APPROVERS,
  DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
  DEFAULT_APPROVAL_LINE_BOX_NAME,
} from './utils/TemplateApprovalLine';
export {
  APPROVAL_LINE_LAYOUT_CLASSIC,
  APPROVAL_LINE_LAYOUT_MATRIX,
  APPROVAL_LINE_LAYOUT_ROLE_GRID,
  APPROVAL_LINE_LAYOUT_OPTIONS,
  CreateApprovalLineExtraRow,
  GetDefaultColumnPresetForLayout,
  GetDefaultExtraRowsForLayout,
} from './utils/TemplateApprovalLineConfig';
export { APPROVAL_LINE_PLACEMENT_OPTIONS } from './utils/TemplateApprovalLineBlock';
export {
  INLINE_PLACEMENT_FIELD_TYPES,
  supportsTemplateFieldBodyLayout,
  TEMPLATE_FIELD_ALIGN_OPTIONS,
  TEMPLATE_FIELD_INLINE_WIDTH_OPTIONS,
  TEMPLATE_FIELD_PLACEMENT_INLINE,
  TEMPLATE_FIELD_PLACEMENT_OPTIONS,
  TEMPLATE_FIELD_WIDTH_OPTIONS,
} from './utils/TemplateFieldLayout';
