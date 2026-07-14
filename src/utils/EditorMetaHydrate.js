/**
 * 저장 HTML 기준 에디터 메타 일괄 복원 (새로고침·미리보기)
 */
import {
  $hydrateTableCellMetaFromSavedHtml,
  scheduleHydrateTableCellMeta,
} from './TableCellMetaHydrate';
import { scheduleHydrateTableCellVerticalAlign } from './TableCellVerticalAlign';
import {
  finishHydratingFromSaved,
  startHydratingFromSaved,
} from './EditorBootstrap';
import { POL_BACKGROUND_UPDATE_OPTIONS } from './EditorScrollGuard';
import { $hydrateApprovalLineSizesFromSavedHtml } from './TemplateApprovalLineDomSync';
import {
  $hydrateTableColWidthsFromSavedHtml,
  $hydrateTableRowSizesFromSavedHtml,
  $hydrateTableSizesFromDom,
} from './TableCellWidth';
import {
  $hydrateDynamicTableRowsFromEditorDom,
  $hydrateTableExpandableFromSavedHtml,
} from './TableExpandable';

/** @param {import('lexical').LexicalEditor} editor */
export function $hydrateEditorMetaFromSavedHtml(editor, htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return;
  }

  $hydrateTableCellMetaFromSavedHtml(editor, trimmed);
  $hydrateTableColWidthsFromSavedHtml(editor, trimmed);
  $hydrateTableRowSizesFromSavedHtml(editor, trimmed);
  $hydrateTableExpandableFromSavedHtml(editor, trimmed);
  $hydrateDynamicTableRowsFromEditorDom(editor);
  $hydrateApprovalLineSizesFromSavedHtml(editor, trimmed);
  $hydrateTableSizesFromDom(editor);
}

/** Decorator·표 DOM이 붙은 뒤 한 번에 복원 */
export function scheduleHydrateEditorMetaFromSavedHtml(editor, htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return;
  }

  startHydratingFromSaved();

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        editor.update(() => {
          $hydrateEditorMetaFromSavedHtml(editor, trimmed);
        }, POL_BACKGROUND_UPDATE_OPTIONS);
        scheduleHydrateTableCellVerticalAlign(editor, trimmed);
        finishHydratingFromSaved();
      });
    });
  });
}

/** HTML 전체 파싱 로드 경로 (HtmlHydratePlugin) */
export function scheduleHydrateEditorMetaAfterHtmlLoad(editor, htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return;
  }

  startHydratingFromSaved();
  scheduleHydrateTableCellMeta(editor, trimmed);
  scheduleHydrateTableCellVerticalAlign(editor, trimmed);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        editor.update(() => {
          $hydrateEditorMetaFromSavedHtml(editor, trimmed);
        }, POL_BACKGROUND_UPDATE_OPTIONS);
        finishHydratingFromSaved();
      });
    });
  });
}
