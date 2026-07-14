import { useEffect, useRef } from 'react';

import { usePolDesignTemplateFieldSelect, usePolSelectedTemplateFieldKey } from '../context/TemplateFieldSelectContext';
import TemplateFieldDesignChrome from './TemplateFieldDesignChrome';
import { ApplyApprovalLineSizesToTable } from '../utils/TemplateApprovalLineSizes';
import TemplateApprovalLineTable from './TemplateApprovalLineTable';
import { useMemo } from 'react';

import { usePolApprovalDraftSteps } from '../context/ApprovalDraftContext';
import { useApprovalLineDesignSizing, usePolDraftMode, usePolTemplatePreviewMode } from '../context/EditorModeContext';
import { ResolveActiveColumnCount } from '../utils/TemplateApprovalLineConfig';

export default function TemplateApprovalLineComponent({
  nodeKey,
  fieldId,
  boxName,
  layoutVariant,
  maxApprovers,
  columnPreset,
  extraRows,
  embeddedFields,
  labelWidth,
  approverColWidths,
  headerHeight,
  signHeight,
  extraRowHeight,
}) {
  const isDraft = usePolDraftMode();
  const isTemplatePreview = usePolTemplatePreviewMode();
  const useDesignSizing = useApprovalLineDesignSizing();
  const approvalStepsRaw = usePolApprovalDraftSteps();
  const approvalSteps = useMemo(
    () => (Array.isArray(approvalStepsRaw) ? approvalStepsRaw : []),
    [approvalStepsRaw],
  );
  const selectedNodeKey = usePolSelectedTemplateFieldKey();
  const isSelected = selectedNodeKey === nodeKey;
  const handleDesignSelect = usePolDesignTemplateFieldSelect(nodeKey);
  const tableRef = useRef(null);

  const columnCount = ResolveActiveColumnCount({
    layoutVariant,
    maxApprovers,
    columnPreset,
    approvalSteps,
    isDraft,
    isTemplatePreview,
  });

  useEffect(() => {
    const table = tableRef.current;
    if (!table) {
      return;
    }
    ApplyApprovalLineSizesToTable(
      table,
      { labelWidth, approverColWidths, headerHeight, signHeight, extraRowHeight },
      columnCount,
      { isDraft: !useDesignSizing },
    );
  }, [
    labelWidth,
    approverColWidths,
    headerHeight,
    signHeight,
    extraRowHeight,
    columnCount,
    useDesignSizing,
  ]);

  return (
    <TemplateFieldDesignChrome
      nodeKey={nodeKey}
      className={`pol-template-field pol-template-field--approvalLine${
        isSelected ? ' pol-template-field--selected' : ''
      }${!isDraft ? ' pol-template-field--selectable' : ''}`}
      data-template-field-id={fieldId}
      data-template-field-type="approvalLine"
      onPointerDownCapture={!isDraft ? handleDesignSelect : undefined}
    >
      <table
        ref={tableRef}
        className="pol-template-approval-line-table"
        data-template-field-id={fieldId}
        data-template-field-type="approvalLine"
        data-template-approval-line-node-key={nodeKey}
        data-template-box-name={boxName}
        data-template-layout-variant={layoutVariant}
        data-template-max-approvers={String(maxApprovers)}
      >
        <colgroup>
          <col className="pol-template-approval-line-label-col" />
          {Array.from({ length: columnCount }).map((_, index) => (
            <col key={`col-${index}`} />
          ))}
        </colgroup>
        <TemplateApprovalLineTable
          fieldId={fieldId}
          boxName={boxName}
          layoutVariant={layoutVariant}
          maxApprovers={maxApprovers}
          columnPreset={columnPreset}
          extraRows={extraRows}
          embeddedFields={embeddedFields}
        />
      </table>
    </TemplateFieldDesignChrome>
  );
}
