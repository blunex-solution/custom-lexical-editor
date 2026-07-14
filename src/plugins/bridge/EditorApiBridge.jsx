import { $generateNodesFromDOM } from '@lexical/html';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import {
  $createParagraphNode,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isRangeSelection,
} from 'lexical';
import { useEffect } from 'react';

import { captureLexicalEditorPreviewSnapshot } from '../../utils/EditorPreviewSnapshot';
import { exportPolHtmlFromEditor } from '../../utils/TableCellBorder';
import { hydrateFormBlockDomAttributes } from '../../utils/FormBlockControl';
import { focusEditorIfAppropriate } from '../../utils/EditorFocus';
import {
  consumeFieldInsertPreservedCellTarget,
  resetFieldInsertPreservedCellTarget,
} from '../../utils/TemplateFieldInsert';
import {
  registerCheckboxFieldSnapshots,
  scheduleHydrateTemplateCheckboxFields,
} from '../../utils/TemplateFieldCheckbox';
import { $insertTemplateAutoField } from '../../utils/TemplateAutoFieldInsert';
import { $insertTemplateCheckboxField } from '../../utils/TemplateCheckboxInsert';
import { $insertTemplateInputField } from '../../utils/TemplateInputInsert';
import { $insertTemplateRadioField } from '../../utils/TemplateRadioInsert';
import {
  $insertTemplateApprovalLineField,
  $listTemplateApprovalLineFields,
  $reorderTemplateApprovalLineFields,
} from '../../utils/TemplateApprovalLineInsert';
import {
  $getApprovalLineWrapMode,
  $setApprovalLineWrapMode,
} from '../../utils/TemplateApprovalLineBlock';
import { $isTemplateApprovalLineNode } from '../../nodes/TemplateApprovalLineNode';
import {
  $findSelectableTemplateFieldByFieldId,
  $inTemplateFieldMetaUpdateScope,
  $patchSelectableTemplateField,
  $readSelectableTemplateField,
  TEMPLATE_FIELD_META_UPDATE_TAG,
} from '../../utils/TemplateFieldUpdate';
import { scheduleHydrateTableCellMeta } from '../../utils/TableCellMetaHydrate';
import { scheduleHydrateTableCellVerticalAlign } from '../../utils/TableCellVerticalAlign';
import { scheduleHydrateTableSizes } from '../../utils/TableCellWidth';
import { scheduleHydrateLogoTitleHeaderLayouts, scheduleHydrateLogoTitleHeaderTextStyles } from '../../utils/LogoTitleHeaderLayout';
import { scheduleHydrateInlineTextStyles } from '../../utils/InlineTextStyleSync';
import { pickInsertDraftImage, insertDraftImageFromFile } from '../../utils/DraftTableCellImage';
import {
  $readTableExpandableMeta,
  $setTableExpandableConfig,
  $getTableNodeByKey,
} from '../../utils/TableExpandable';

function runTemplateFieldInsert(editor, insert) {
  resetFieldInsertPreservedCellTarget();
  insert();
  const preservedTarget = consumeFieldInsertPreservedCellTarget();
  if (!preservedTarget) {
    focusEditorIfAppropriate(editor);
  }
  return preservedTarget;
}

function parseHtmlToNodes(editor, htmlString) {
  const parser = new DOMParser();
  const dom = parser.parseFromString(
    `<div id="pol-lex-html-wrap">${htmlString}</div>`,
    'text/html'
  );
  const wrap = dom.getElementById('pol-lex-html-wrap');
  if (!wrap) return [];
  return $generateNodesFromDOM(editor, wrap) || [];
}

/**
 * hostRef.current = { insertHtml, setHtml, getHtml, insertTable, focus }
 */
export default function EditorApiBridge({ hostRef }) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    if (!hostRef) {
      return undefined;
    }

    hostRef.current = {
      insertHtml(htmlString) {
        registerCheckboxFieldSnapshots(editor, htmlString);
        editor.update(() => {
          const nodes = parseHtmlToNodes(editor, htmlString);
          if (!nodes.length) return;
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            selection.insertNodes(nodes);
          } else {
            const root = $getRoot();
            root.selectEnd();
            const sel = $getSelection();
            if ($isRangeSelection(sel)) {
              sel.insertNodes(nodes);
            } else {
              nodes.forEach((n) => root.append(n));
            }
          }
        });
        scheduleHydrateTemplateCheckboxFields(editor);
        focusEditorIfAppropriate(editor);
      },
      insertTemplateCheckboxField(field) {
        return runTemplateFieldInsert(editor, () => {
          $insertTemplateCheckboxField(editor, field);
          scheduleHydrateTemplateCheckboxFields(editor);
        });
      },
      insertTemplateInputField(field) {
        return runTemplateFieldInsert(editor, () => {
          $insertTemplateInputField(editor, field);
        });
      },
      insertTemplateRadioField(field) {
        return runTemplateFieldInsert(editor, () => {
          $insertTemplateRadioField(editor, field);
        });
      },
      insertTemplateAutoField(field) {
        return runTemplateFieldInsert(editor, () => {
          $insertTemplateAutoField(editor, field);
        });
      },
      insertTemplateApprovalLineField(field) {
        return runTemplateFieldInsert(editor, () => {
          $insertTemplateApprovalLineField(editor, field);
        });
      },
      listApprovalLines() {
        return $listTemplateApprovalLineFields(editor);
      },
      reorderApprovalLines(orderedFieldIds) {
        $reorderTemplateApprovalLineFields(editor, orderedFieldIds);
      },
      updateTemplateField(nodeKey, patch) {
        editor.update(
          () => {
            $inTemplateFieldMetaUpdateScope(() => {
              const node = $getNodeByKey(nodeKey);
              if (!node) {
                return;
              }
              $patchSelectableTemplateField(node, patch);
            });
          },
          { tag: TEMPLATE_FIELD_META_UPDATE_TAG },
        );
      },
      updateApprovalLineField(nodeKey, patch = {}) {
        editor.update(
          () => {
            $inTemplateFieldMetaUpdateScope(() => {
              const node = $getNodeByKey(nodeKey);
              if (!$isTemplateApprovalLineNode(node)) {
                return;
              }
              const { wrapMode, ...fieldPatch } = patch;
              if (
                fieldPatch.boxName !== undefined ||
                fieldPatch.layoutVariant !== undefined ||
                fieldPatch.maxApprovers !== undefined ||
                fieldPatch.columnPreset !== undefined ||
                fieldPatch.extraRows !== undefined
              ) {
                $patchSelectableTemplateField(node, fieldPatch);
              }
              if (wrapMode !== undefined) {
                $setApprovalLineWrapMode(node, wrapMode);
              }
            });
          },
          { tag: TEMPLATE_FIELD_META_UPDATE_TAG },
        );
      },
      getTemplateField(nodeKey) {
        let meta = null;
        editor.getEditorState().read(() => {
          const node = $getNodeByKey(nodeKey);
          if (!node) {
            return;
          }
          meta = $readSelectableTemplateField(node);
        });
        return meta;
      },
      selectTemplateFieldByFieldId(fieldId) {
        return $findSelectableTemplateFieldByFieldId(editor, fieldId);
      },
      getApprovalLineWrapMode(nodeKey) {
        let mode = 'block';
        editor.getEditorState().read(() => {
          const node = $getNodeByKey(nodeKey);
          if ($isTemplateApprovalLineNode(node)) {
            mode = $getApprovalLineWrapMode(node);
          }
        });
        return mode;
      },
      setApprovalLineWrapMode(nodeKey, mode) {
        editor.update(
          () => {
            const node = $getNodeByKey(nodeKey);
            if ($isTemplateApprovalLineNode(node)) {
              $setApprovalLineWrapMode(node, mode);
            }
          },
          { tag: TEMPLATE_FIELD_META_UPDATE_TAG },
        );
      },
      setHtml(htmlString) {
        registerCheckboxFieldSnapshots(editor, htmlString, { replace: true });
        editor.update(() => {
          const root = $getRoot();
          root.clear();
          const trimmed = (htmlString || '').trim();
          if (!trimmed) {
            root.append($createParagraphNode());
            return;
          }
          const nodes = parseHtmlToNodes(editor, trimmed);
          if (nodes.length) {
            nodes.forEach((node) => root.append(node));
          } else {
            root.append($createParagraphNode());
          }
        });
        if ((htmlString || '').trim()) {
          scheduleHydrateTableSizes(editor);
          scheduleHydrateTableCellMeta(editor, htmlString);
          scheduleHydrateTableCellVerticalAlign(editor, htmlString);
          queueMicrotask(() => hydrateFormBlockDomAttributes(editor));
          scheduleHydrateLogoTitleHeaderLayouts(editor);
          scheduleHydrateLogoTitleHeaderTextStyles(editor, htmlString);
          scheduleHydrateInlineTextStyles(editor, htmlString);
          scheduleHydrateTemplateCheckboxFields(editor);
        }
        focusEditorIfAppropriate(editor);
      },
      insertTable(rows = 4, cols = 4, includeHeaders = false) {
        editor.dispatchCommand(INSERT_TABLE_COMMAND, {
          columns: String(cols),
          rows: String(rows),
          includeHeaders,
        });
        focusEditorIfAppropriate(editor);
      },
      getHtml() {
        return exportPolHtmlFromEditor(editor);
      },
      getEditorStateJson() {
        return JSON.stringify(editor.getEditorState().toJSON());
      },
      capturePreviewSnapshot() {
        return captureLexicalEditorPreviewSnapshot(editor);
      },
      updateTableExpandable(tableNodeKey, { expandable }) {
        editor.update(
          () => {
            const tableNode = $getTableNodeByKey(tableNodeKey);
            if (tableNode) {
              $setTableExpandableConfig(tableNode, editor, { expandable });
            }
          },
          { tag: TEMPLATE_FIELD_META_UPDATE_TAG },
        );
      },
      readTableExpandable(tableNodeKey) {
        let meta = null;
        editor.getEditorState().read(() => {
          const tableNode = $getTableNodeByKey(tableNodeKey);
          if (tableNode) {
            meta = $readTableExpandableMeta(tableNode, editor);
          }
        });
        return meta;
      },
      pickInsertDraftImage() {
        pickInsertDraftImage(editor);
      },
      insertDraftImageFromFile(file) {
        insertDraftImageFromFile(editor, file);
      },
      focus() {
        focusEditorIfAppropriate(editor);
      },
    };
    return () => {
      hostRef.current = null;
    };
  }, [editor, hostRef]);

  return null;
}
