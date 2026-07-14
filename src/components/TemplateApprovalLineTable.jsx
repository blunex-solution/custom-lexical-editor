import { useMemo } from 'react';

import { useImeSafeControlledValue } from '../hooks/useImeSafeControlledValue';
import { applyCellDiagonalToElement } from '../utils/TableCellDiagonal';
import { usePolApprovalDraftSteps, usePolApprovalDraftValueChange, usePolApprovalDraftValues } from '../context/ApprovalDraftContext';
import { usePolDraftMode, usePolEditorMode, usePolTemplatePreviewMode } from '../context/EditorModeContext';
import { normalizeEmbeddedFields } from '../utils/ApprovalLineEmbeddedField';
import TemplateEmbeddedFieldHost from './TemplateEmbeddedFieldHost';
import {
  APPROVAL_LINE_LAYOUT_CLASSIC,
  APPROVAL_LINE_LAYOUT_MATRIX,
  APPROVAL_LINE_LAYOUT_ROLE_GRID,
  BuildExtraRowColspans,
  GetApprovalLineExtraValueKey,
  NormalizeColumnPreset,
  NormalizeExtraRows,
  NormalizeLayoutVariant,
  ResolveActiveColumnCount,
  ResolveExtraRowSegments,
} from '../utils/TemplateApprovalLineConfig';

function ApprovalLineCellContent({ slot, embeddedFields, fallback }) {
  const embedded = embeddedFields?.find((row) => row.slot === slot);
  if (embedded) {
    return (
      <div className="pol-template-embedded-field-host">
        <TemplateEmbeddedFieldHost embedded={embedded} />
      </div>
    );
  }
  return fallback;
}

function resolveHeaderLabel(columnPreset, index, step) {
  if (step?.role === '기안') {
    return '기안';
  }
  if (step?.jobTitle?.trim()) {
    return step.jobTitle.trim();
  }
  if (step?.title?.trim()) {
    return step.title.trim();
  }
  if (columnPreset[index]?.trim()) {
    return columnPreset[index].trim();
  }
  return '\u00A0';
}

function stopTableInputBubble(event) {
  event.stopPropagation();
}

function ApprovalLineExtraInput({
  id,
  value,
  placeholder,
  onCommit,
}) {
  const input = useImeSafeControlledValue(value, onCommit);

  return (
    <input
      id={id}
      type="text"
      value={input.value}
      placeholder={placeholder}
      className="pol-template-approval-line-extra-input-field"
      onChange={input.onChange}
      onCompositionStart={input.onCompositionStart}
      onCompositionEnd={input.onCompositionEnd}
      onPointerDown={stopTableInputBubble}
      onMouseDown={stopTableInputBubble}
    />
  );
}

function resolveSignName(step) {
  if (!step) {
    return '\u00A0';
  }
  const raw = step.name || '';
  return raw.split(' ')[0] || raw || '\u00A0';
}

function resolveSignCellContent(step, skipped, showSignName) {
  if (skipped || !showSignName) {
    return '\u00A0';
  }
  return resolveSignName(step);
}

function ApprovalLineExtraRowCells({
  fieldId,
  row,
  columnCount,
  isDraft,
  isTemplatePreview,
  embeddedFields,
}) {
  const templateValues = usePolApprovalDraftValues();
  const onTemplateValueChange = usePolApprovalDraftValueChange();
  const valueKey = GetApprovalLineExtraValueKey(fieldId, row.key);
  const colspans = BuildExtraRowColspans(columnCount, ResolveExtraRowSegments(row, columnCount));
  const storedValue = templateValues?.[valueKey] ?? '';

  if (!isDraft || isTemplatePreview) {
    return colspans.map((colspan, index) => {
      const slot = `extra:${row.key}:${index}`;
      return (
        <td
          key={`${row.key}-${index}`}
          colSpan={colspan > 1 ? colspan : undefined}
          className="pol-template-approval-line-extra-cell"
          data-approval-line-segment-index={String(index)}
        >
          <ApprovalLineCellContent
            slot={slot}
            embeddedFields={embeddedFields}
            fallback={'\u00A0'}
          />
        </td>
      );
    });
  }

  if (colspans.length === 1) {
    const slot = `extra:${row.key}:0`;
    const embedded = embeddedFields?.find((item) => item.slot === slot);
    return (
      <td
        colSpan={colspans[0] > 1 ? colspans[0] : undefined}
        className="pol-template-approval-line-extra-cell"
        data-approval-line-segment-index="0"
      >
        {embedded ? (
          <TemplateEmbeddedFieldHost embedded={embedded} />
        ) : (
          <ApprovalLineExtraInput
            id={`approval-line-extra-${fieldId}-${row.key}`}
            value={String(storedValue)}
            onCommit={(nextValue) => onTemplateValueChange?.(valueKey, nextValue)}
          />
        )}
      </td>
    );
  }

  return colspans.map((colspan, index) => {
    const slot = `extra:${row.key}:${index}`;
    const embedded = embeddedFields?.find((item) => item.slot === slot);
    const segmentKey = `${valueKey}-${index}`;
    const segmentValue = templateValues?.[segmentKey] ?? (index === 0 ? storedValue : '');
    return (
      <td
        key={`${row.key}-${index}`}
        colSpan={colspan > 1 ? colspan : undefined}
        className="pol-template-approval-line-extra-cell"
        data-approval-line-segment-index={String(index)}
      >
        {embedded ? (
          <TemplateEmbeddedFieldHost embedded={embedded} />
        ) : (
          <ApprovalLineExtraInput
            id={`approval-line-extra-${fieldId}-${row.key}-${index}`}
            value={String(segmentValue)}
            onCommit={(nextValue) => onTemplateValueChange?.(segmentKey, nextValue)}
          />
        )}
      </td>
    );
  });
}

function ClassicApprovalLineTable({
  fieldId,
  boxName,
  columnCount,
  columnPreset,
  extraRows,
  embeddedFields,
  approvalSteps,
  isDraft,
  isTemplatePreview,
  showSignName,
}) {
  return (
    <tbody>
      <tr>
        <td rowSpan={2} className="pol-template-approval-line-box-name">
          <ApprovalLineCellContent
            slot="box"
            embeddedFields={embeddedFields}
            fallback={boxName}
          />
        </td>
        {Array.from({ length: columnCount }).map((_, index) => (
          <td key={`header-${index}`} className="pol-template-approval-line-header">
            <ApprovalLineCellContent
              slot={`header:${index}`}
              embeddedFields={embeddedFields}
              fallback={resolveHeaderLabel(columnPreset, index, approvalSteps[index])}
            />
          </td>
        ))}
      </tr>
      <tr>
        {Array.from({ length: columnCount }).map((_, index) => {
          const step = approvalSteps[index];
          const skipped = Boolean(step?.skipped);
          return (
            <td
              key={`sign-${index}`}
              className={`pol-template-approval-line-sign${skipped ? ' is-skipped' : ''}`}
              data-approval-skipped={skipped ? '1' : undefined}
              ref={(element) => {
                if (element) {
                  applyCellDiagonalToElement(element, skipped);
                }
              }}
            >
              <ApprovalLineCellContent
                slot={`sign:${index}`}
                embeddedFields={embeddedFields}
                fallback={resolveSignCellContent(step, skipped, showSignName)}
              />
            </td>
          );
        })}
      </tr>
      {extraRows.map((row) => (
        <tr
          key={row.key}
          className="pol-template-approval-line-extra-row"
          data-extra-row-key={row.key}
        >
          <td className="pol-template-approval-line-row-label">
            <ApprovalLineCellContent
              slot={`row-label:${row.key}`}
              embeddedFields={embeddedFields}
              fallback={row.label}
            />
          </td>
          <ApprovalLineExtraRowCells
            fieldId={fieldId}
            row={row}
            columnCount={columnCount}
            isDraft={isDraft}
            isTemplatePreview={isTemplatePreview}
            embeddedFields={embeddedFields}
          />
        </tr>
      ))}
    </tbody>
  );
}

function RoleGridApprovalLineTable({
  fieldId,
  boxName,
  columnCount,
  columnPreset,
  extraRows,
  embeddedFields,
  approvalSteps,
  isDraft,
  isTemplatePreview,
  showSignName,
}) {
  return (
    <tbody>
      <tr>
        <td rowSpan={2} className="pol-template-approval-line-box-name">
          <ApprovalLineCellContent
            slot="box"
            embeddedFields={embeddedFields}
            fallback={boxName}
          />
        </td>
        {Array.from({ length: columnCount }).map((_, index) => (
          <td key={`header-${index}`} className="pol-template-approval-line-header">
            <ApprovalLineCellContent
              slot={`header:${index}`}
              embeddedFields={embeddedFields}
              fallback={resolveHeaderLabel(columnPreset, index, approvalSteps[index])}
            />
          </td>
        ))}
      </tr>
      <tr>
        {Array.from({ length: columnCount }).map((_, index) => {
          const step = approvalSteps[index];
          const skipped = Boolean(step?.skipped);
          return (
            <td
              key={`sign-${index}`}
              className={`pol-template-approval-line-sign${skipped ? ' is-skipped' : ''}`}
              data-approval-skipped={skipped ? '1' : undefined}
              ref={(element) => {
                if (element) {
                  applyCellDiagonalToElement(element, skipped);
                }
              }}
            >
              <ApprovalLineCellContent
                slot={`sign:${index}`}
                embeddedFields={embeddedFields}
                fallback={resolveSignCellContent(step, skipped, showSignName)}
              />
            </td>
          );
        })}
      </tr>
      {extraRows.map((row) => (
        <tr
          key={row.key}
          className="pol-template-approval-line-extra-row"
          data-extra-row-key={row.key}
        >
          <td className="pol-template-approval-line-row-label">
            <ApprovalLineCellContent
              slot={`row-label:${row.key}`}
              embeddedFields={embeddedFields}
              fallback={row.label}
            />
          </td>
          <ApprovalLineExtraRowCells
            fieldId={fieldId}
            row={row}
            columnCount={columnCount}
            isDraft={isDraft}
            isTemplatePreview={isTemplatePreview}
            embeddedFields={embeddedFields}
          />
        </tr>
      ))}
    </tbody>
  );
}

function MatrixApprovalLineTable({
  fieldId,
  boxName,
  columnCount,
  columnPreset,
  extraRows,
  embeddedFields,
  approvalSteps,
  isDraft,
  isTemplatePreview,
  showSignName,
}) {
  return (
    <tbody>
      <tr>
        <td className="pol-template-approval-line-row-label">
          <ApprovalLineCellContent
            slot="box"
            embeddedFields={embeddedFields}
            fallback={boxName}
          />
        </td>
        {Array.from({ length: columnCount }).map((_, index) => (
          <td key={`header-${index}`} className="pol-template-approval-line-header">
            <ApprovalLineCellContent
              slot={`header:${index}`}
              embeddedFields={embeddedFields}
              fallback={(
                <>
                  <div className="pol-template-approval-line-header-role">
                    {resolveHeaderLabel(columnPreset, index, approvalSteps[index])}
                  </div>
                  {showSignName && isDraft && approvalSteps[index] ? (
                    <div className="pol-template-approval-line-header-sign">
                      {approvalSteps[index]?.skipped ? (
                        <span className="pol-template-approval-line-sign-skip">/</span>
                      ) : (
                        resolveSignName(approvalSteps[index])
                      )}
                    </div>
                  ) : null}
                </>
              )}
            />
          </td>
        ))}
      </tr>
      {extraRows.map((row) => (
        <tr
          key={row.key}
          className="pol-template-approval-line-extra-row"
          data-extra-row-key={row.key}
        >
          <td className="pol-template-approval-line-row-label">
            <ApprovalLineCellContent
              slot={`row-label:${row.key}`}
              embeddedFields={embeddedFields}
              fallback={row.label}
            />
          </td>
          <ApprovalLineExtraRowCells
            fieldId={fieldId}
            row={row}
            columnCount={columnCount}
            isDraft={isDraft}
            isTemplatePreview={isTemplatePreview}
            embeddedFields={embeddedFields}
          />
        </tr>
      ))}
    </tbody>
  );
}

export default function TemplateApprovalLineTable({
  fieldId,
  boxName,
  layoutVariant,
  maxApprovers,
  columnPreset,
  extraRows,
  embeddedFields,
}) {
  const isDraft = usePolDraftMode();
  const isTemplatePreview = usePolTemplatePreviewMode();
  const isWriteDraft = usePolEditorMode() === 'draft';
  const showSignName = !isWriteDraft;
  const approvalStepsRaw = usePolApprovalDraftSteps();
  const approvalSteps = useMemo(
    () => (Array.isArray(approvalStepsRaw) ? approvalStepsRaw : []),
    [approvalStepsRaw],
  );
  const normalizedLayout = NormalizeLayoutVariant(layoutVariant);
  const normalizedPreset = useMemo(
    () => NormalizeColumnPreset(columnPreset, normalizedLayout, maxApprovers),
    [columnPreset, normalizedLayout, maxApprovers],
  );
  const normalizedExtraRows = useMemo(
    () => NormalizeExtraRows(extraRows, normalizedLayout),
    [extraRows, normalizedLayout],
  );
  const normalizedEmbeddedFields = useMemo(
    () => normalizeEmbeddedFields(embeddedFields),
    [embeddedFields],
  );
  const columnCount = ResolveActiveColumnCount({
    layoutVariant: normalizedLayout,
    maxApprovers,
    columnPreset: normalizedPreset,
    approvalSteps,
    isDraft,
    isTemplatePreview,
  });

  const tableProps = {
    fieldId,
    boxName,
    columnCount,
    columnPreset: normalizedPreset,
    approvalSteps,
    isDraft,
    isTemplatePreview,
    showSignName,
    embeddedFields: normalizedEmbeddedFields,
  };

  let body = null;
  if (normalizedLayout === APPROVAL_LINE_LAYOUT_ROLE_GRID) {
    body = (
      <RoleGridApprovalLineTable
        {...tableProps}
        extraRows={normalizedExtraRows}
      />
    );
  } else if (normalizedLayout === APPROVAL_LINE_LAYOUT_MATRIX) {
    body = (
      <MatrixApprovalLineTable
        {...tableProps}
        extraRows={normalizedExtraRows}
      />
    );
  } else {
    body = (
      <ClassicApprovalLineTable
        {...tableProps}
        extraRows={normalizedExtraRows}
      />
    );
  }

  return body;
}
