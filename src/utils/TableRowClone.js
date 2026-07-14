/**
 * 확장 가능 표 — 양식 필드 구조 복제·동적 행 삭제
 *
 * 행 추가 시 마지막 고정(양식) 행을 기준으로 셀 레이아웃을 맞추고,
 * 템플릿 항목 필드(텍스트·체크박스·라디오·자동입력 등)만 새 ID로 복제한다.
 * 일반 텍스트·이미지 등 정적 내용은 복사하지 않는다.
 */
import {
  $createTableCellNode,
  $createTableRowNode,
  $isTableCellNode,
  $isTableNode,
  $isTableRowNode,
} from '@lexical/table';
import {
  $createParagraphNode,
  $getNodeByKey,
  $isParagraphNode,
} from 'lexical';

import { getPolTableCellBorderStore } from './TableCellBorder';
import { getPolTableCellTextAlignStore } from './TableCellTextAlign';
import { getPolTableCellDiagonalStore } from './TableCellDiagonal';
import {
  clearTableRowDynamic,
  isTableRowDynamic,
  markTableRowDynamic,
  syncTableRowDynamicDom,
} from './TableExpandable';
import { $createTemplateAutoFieldNode, $isTemplateAutoFieldNode } from '../nodes/TemplateAutoFieldNode';
import { $createTemplateCheckboxFieldNode, $isTemplateCheckboxFieldNode } from '../nodes/TemplateCheckboxFieldNode';
import {
  $createTemplateInputFieldNode,
  $isTemplateInputFieldNode,
} from '../nodes/TemplateInputFieldNode';
import { $createTemplateRadioFieldNode, $isTemplateRadioFieldNode } from '../nodes/TemplateRadioFieldNode';
import { $recalculateAllTableSumFields, TABLE_SUM_UPDATE_TAG } from './TemplateTableSum';
import { $syncTableRowHeightFromCellDom } from './TableRowFit';

function createTemplateFieldId() {
  return `fld-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function $isDynamicTableRow(row, editor) {
  return isTableRowDynamic(editor, row.getKey());
}

/** 양식 설계 행 — 동적 행이 있으면 마지막 고정 행, 없으면 마지막 행 */
function $findTableRowTemplateSource(tableNode, editor) {
  const rows = tableNode.getChildren().filter($isTableRowNode);
  if (!rows.length) {
    return null;
  }

  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i];
    if (!$isDynamicTableRow(row, editor)) {
      return row;
    }
  }

  return rows[rows.length - 1];
}

function $cloneTemplateFieldNode(node) {
  if ($isTemplateInputFieldNode(node)) {
    return $createTemplateInputFieldNode({
      fieldId: createTemplateFieldId(),
      fieldType: node.getFieldType(),
      label: node.getLabel(),
      placeholder: node.getPlaceholder(),
      options: [...node.getOptions()],
      value: '',
      valueEnd: '',
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
    });
  }

  if ($isTemplateCheckboxFieldNode(node)) {
    return $createTemplateCheckboxFieldNode({
      fieldId: createTemplateFieldId(),
      label: node.getLabel(),
      options: [...node.getOptions()],
      checkedLabels: [],
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
    });
  }

  if ($isTemplateRadioFieldNode(node)) {
    return $createTemplateRadioFieldNode({
      fieldId: createTemplateFieldId(),
      label: node.getLabel(),
      options: [...node.getOptions()],
      selectedValue: '',
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
    });
  }

  if ($isTemplateAutoFieldNode(node)) {
    return $createTemplateAutoFieldNode({
      fieldId: createTemplateFieldId(),
      autoType: node.getAutoType(),
      value: '',
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
    });
  }

  return null;
}

function $cloneCellContentForDraftRow(node) {
  const clonedField = $cloneTemplateFieldNode(node);
  if (clonedField) {
    return clonedField;
  }

  if ($isParagraphNode(node)) {
    const paragraph = $createParagraphNode();
    node.getChildren().forEach((child) => {
      const cloned = $cloneCellContentForDraftRow(child);
      if (cloned) {
        paragraph.append(cloned);
      }
    });
    return paragraph.getChildrenSize() > 0 ? paragraph : null;
  }

  return null;
}

function $copyCellMeta(editor, sourceCell, targetCell) {
  const sourceKey = sourceCell.getKey();
  const targetKey = targetCell.getKey();

  const border = getPolTableCellBorderStore(editor).get(sourceKey);
  if (border) {
    getPolTableCellBorderStore(editor).set(targetKey, border);
  }

  const align = getPolTableCellTextAlignStore(editor).get(sourceKey);
  if (align) {
    getPolTableCellTextAlignStore(editor).set(targetKey, align);
  }

  if (getPolTableCellDiagonalStore(editor).get(sourceKey)) {
    getPolTableCellDiagonalStore(editor).set(targetKey, true);
  }
}

function $cloneTableCellFromTemplate(sourceCell, editor) {
  const newCell = $createTableCellNode(sourceCell.getHeaderStyles());
  if (sourceCell.getColSpan() > 1) {
    newCell.setColSpan(sourceCell.getColSpan());
  }
  if (sourceCell.getRowSpan() > 1) {
    newCell.setRowSpan(sourceCell.getRowSpan());
  }
  if (sourceCell.getWidth()) {
    newCell.setWidth(sourceCell.getWidth());
  }

  sourceCell.getChildren().forEach((child) => {
    const cloned = $cloneCellContentForDraftRow(child);
    if (cloned) {
      newCell.append(cloned);
    }
  });

  if (newCell.getChildrenSize() === 0) {
    newCell.append($createParagraphNode());
  }

  $copyCellMeta(editor, sourceCell, newCell);
  return newCell;
}

function $cloneTableRowForDraft(sourceRow, editor) {
  const newRow = $createTableRowNode();
  const sourceHeight = sourceRow.getHeight();
  if (sourceHeight !== undefined) {
    newRow.setHeight(sourceHeight);
  }

  sourceRow.getChildren().forEach((cell) => {
    if (!$isTableCellNode(cell)) {
      return;
    }
    newRow.append($cloneTableCellFromTemplate(cell, editor));
  });

  return newRow;
}

/** @param {import('@lexical/table').TableNode} tableNode */
export function $appendDraftTableRow(editor, tableNode) {
  if (!$isTableNode(tableNode)) {
    return null;
  }

  const templateRow = $findTableRowTemplateSource(tableNode, editor);
  if (!templateRow) {
    return null;
  }

  const newRow = $cloneTableRowForDraft(templateRow, editor);
  tableNode.append(newRow);
  markTableRowDynamic(editor, newRow.getKey());

  const firstCellKey = newRow.getFirstChild()?.getKey?.();
  if (firstCellKey) {
    requestAnimationFrame(() => {
      $syncTableRowHeightFromCellDom(editor, firstCellKey);
    });
  }

  $recalculateAllTableSumFields();
  return newRow.getKey();
}

export function $countDynamicTableRows(tableNode, editor) {
  if (!$isTableNode(tableNode)) {
    return 0;
  }

  let count = 0;
  tableNode.getChildren().forEach((row) => {
    if (!$isTableRowNode(row)) {
      return;
    }
    if ($isDynamicTableRow(row, editor)) {
      count += 1;
    }
  });
  return count;
}

/** @param {import('@lexical/table').TableNode} tableNode */
export function $removeLastDynamicTableRow(editor, tableNode) {
  if (!$isTableNode(tableNode)) {
    return false;
  }

  const rows = tableNode.getChildren().filter($isTableRowNode);
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i];
    if ($isDynamicTableRow(row, editor)) {
      clearTableRowDynamic(editor, row.getKey());
      syncTableRowDynamicDom(editor, row.getKey(), false);
      row.remove();
      $recalculateAllTableSumFields();
      return true;
    }
  }

  return false;
}

export function $addDraftTableRow(editor, tableKey) {
  let insertedRowKey = null;
  editor.update(
    () => {
      const tableNode = $getNodeByKey(tableKey);
      if (!$isTableNode(tableNode)) {
        return;
      }
      insertedRowKey = $appendDraftTableRow(editor, tableNode);
    },
    { tag: TABLE_SUM_UPDATE_TAG },
  );

  if (insertedRowKey) {
    requestAnimationFrame(() => {
      syncTableRowDynamicDom(editor, insertedRowKey, true);
    });
  }

  return insertedRowKey;
}

export function $deleteDraftTableRow(editor, tableKey) {
  let removed = false;
  editor.update(
    () => {
      const tableNode = $getNodeByKey(tableKey);
      if (!$isTableNode(tableNode)) {
        return;
      }
      removed = $removeLastDynamicTableRow(editor, tableNode);
    },
    { tag: TABLE_SUM_UPDATE_TAG },
  );
  return removed;
}
