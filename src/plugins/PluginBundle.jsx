import DraftImageInsertPlugin from './DraftImageInsertPlugin';
import DraftModePlugin from './DraftModePlugin';
import DraftTableCellImagePlugin from './DraftTableCellImagePlugin';
import DraftTableExpandPlugin from './DraftTableExpandPlugin';
import DocHeaderLayoutSyncPlugin from './DocHeaderLayoutSyncPlugin';
import EditorScrollGuardPlugin from './EditorScrollGuardPlugin';
import ExternalInputFocusGuardPlugin from './ExternalInputFocusGuardPlugin';
import DraggableBlockPlugin from './DraggableBlockPlugin';
import ExcalidrawPlugin from './ExcalidrawPlugin';
import InlineImagePlugin from './InlineImagePlugin';
import LayoutPlugin from './LayoutPlugin';
import LayoutResizePlugin from './LayoutResizePlugin';
import FormBlockControlPlugin from './FormBlockControlPlugin';
import LogoTitleHeaderLayoutPlugin from './LogoTitleHeaderLayoutPlugin';
import PageBreakGuidePlugin from './PageBreakGuidePlugin';
import PageFitPlugin from './PageFitPlugin';
import ParagraphClickPlugin from './ParagraphClickPlugin';
import TableActionMenuPlugin from './TableActionMenuPlugin';
import TableBlockControlPlugin from './TableBlockControlPlugin';
import TableBlockDragPlugin from './TableBlockDragPlugin';
import TableCellBorderPlugin from './TableCellBorderPlugin';
import TableCellDiagonalPlugin from './TableCellDiagonalPlugin';
import TableCellTextAlignPlugin from './TableCellTextAlignPlugin';
import TableCellDeletedPlugin from './TableCellDeletedPlugin';
import TableCellFieldTargetPlugin from './TableCellFieldTargetPlugin';
import TableCellResizerPlugin from './TableCellResizerPlugin';
import TableTemplateFieldPreservePlugin from './TableTemplateFieldPreservePlugin';
import TableCellTypingPlugin from './TableCellTypingPlugin';
import TableLayoutPlugin from './TableLayoutPlugin';
import TemplateApprovalLineWrapPlugin from './TemplateApprovalLineWrapPlugin';
import TemplateApprovalLineDraftPlugin from './TemplateApprovalLineDraftPlugin';
import TemplateApprovalLineResizePlugin from './TemplateApprovalLineResizePlugin';
import TemplateAutoFieldDraftPlugin from './TemplateAutoFieldDraftPlugin';
import TemplateFieldCheckboxPlugin from './TemplateFieldCheckboxPlugin';
import TemplatePreviewContentExpandPlugin from './TemplatePreviewContentExpandPlugin';
import TemplateRadioFieldPlugin from './TemplateRadioFieldPlugin';
import TemplateFieldSelectPlugin from './TemplateFieldSelectPlugin';
import TemplateTableSumPlugin from './TemplateTableSumPlugin';
import TemplateFieldKeyboardPlugin from './TemplateFieldKeyboardPlugin';
import TemplateValuesPlugin from './TemplateValuesPlugin';
import { usePolDraftMode, usePolEditorMode } from '../context/EditorModeContext';

/**
 * PolBasic01 전용 플러그인 (표·레이아웃·이미지·드래그 등)
 * @param {object} props
 * @param {boolean} props.disabled
 * @param {'design' | 'draft'} [props.editorMode]
 * @param {import('react').RefObject} props.pageCanvasRef
 * @param {import('react').RefObject} props.pageViewportRef
 * @param {Array<{id?: string, title?: string, name?: string}>} [props.approvalSteps]
 * @param {(values: Record<string, unknown>) => void} [props.onTemplateValuesChange]
 * @param {(field: object | null) => void} [props.onTemplateFieldSelect]
 * @param {import('react').MutableRefObject} [props.draftEditorActionRef]
 */
export default function PluginBundle({
  disabled,
  editorMode = 'design',
  draggableAnchorEl,
  pageCanvasRef,
  pageViewportRef,
  approvalSteps,
  onTemplateValuesChange,
  onTemplateFieldSelect,
  onTableSelect,
  draftEditorActionRef,
}) {
  const editorModeValue = usePolEditorMode();
  const isDraftLocked = usePolDraftMode();
  const isDraft = editorModeValue === 'draft';
  const isTemplatePreview = editorModeValue === 'templatePreview';

  return (
    <>
      {isDraft ? <DraftTableExpandPlugin /> : null}
      {isDraft ? <DraftModePlugin /> : null}
      {isTemplatePreview ? <TemplatePreviewContentExpandPlugin /> : null}
      {editorModeValue === 'design' ? (
        <DraftImageInsertPlugin actionRef={draftEditorActionRef} />
      ) : null}
      <TemplateFieldKeyboardPlugin />
      {editorModeValue === 'design' ? (
        <DraftTableCellImagePlugin pageCanvasRef={pageCanvasRef} />
      ) : null}
      {isDraft ? <DocHeaderLayoutSyncPlugin /> : null}
      {isDraft ? (
        <TemplateValuesPlugin onTemplateValuesChange={onTemplateValuesChange} />
      ) : null}
      {isDraft ? <TemplateTableSumPlugin /> : null}
      {!isDraftLocked ? <TemplateApprovalLineWrapPlugin /> : null}
      {isDraft ? (
        <TemplateApprovalLineDraftPlugin approvalSteps={approvalSteps} />
      ) : null}
      {isDraft ? <TemplateAutoFieldDraftPlugin /> : null}
      <EditorScrollGuardPlugin />
      <PageBreakGuidePlugin canvasRef={pageCanvasRef} />
      {!isDraftLocked ? <TableCellFieldTargetPlugin /> : null}
      {!isDraftLocked ? <TableCellResizerPlugin /> : null}
      {!isDraftLocked ? <TableTemplateFieldPreservePlugin /> : null}
      {!isDraftLocked ? <TemplateApprovalLineResizePlugin /> : null}
      <TableCellBorderPlugin />
      <TableCellDiagonalPlugin />
      <TableCellTextAlignPlugin />
      <TableCellDeletedPlugin />
      <TableCellTypingPlugin />
      {!disabled ? <TableBlockControlPlugin onTableSelect={onTableSelect} /> : null}
      {!disabled ? (
        <TableActionMenuPlugin
          pageCanvasRef={pageCanvasRef}
          scrollContainerRef={pageViewportRef}
          canvasAnchorEl={draggableAnchorEl}
          cellMerge
        />
      ) : null}
      <ExcalidrawPlugin />
      <InlineImagePlugin />
      <LayoutPlugin />
      {!isDraftLocked && onTemplateFieldSelect ? (
        <TemplateFieldSelectPlugin onTemplateFieldSelect={onTemplateFieldSelect} />
      ) : null}
      <TemplateFieldCheckboxPlugin />
      <TemplateRadioFieldPlugin />
      <LogoTitleHeaderLayoutPlugin />
      {!disabled ? <FormBlockControlPlugin /> : null}
      {!disabled ? <ExternalInputFocusGuardPlugin /> : null}
      {!disabled ? <ParagraphClickPlugin /> : null}
      {!disabled ? <LayoutResizePlugin pageCanvasRef={pageCanvasRef} /> : null}
      <TableLayoutPlugin />
      <PageFitPlugin
        containerRef={pageViewportRef}
        pageSizeId="a4"
        orientation="portrait"
      />
      {draggableAnchorEl && !disabled ? (
        <>
          <TableBlockDragPlugin anchorElem={draggableAnchorEl} />
          <DraggableBlockPlugin anchorElem={draggableAnchorEl} />
        </>
      ) : null}
    </>
  );
}
