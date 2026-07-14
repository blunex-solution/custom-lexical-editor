/**
 * 기안 모드 — 양식 레이아웃 잠금 (템플릿 필드 DecoratorNode만 입력 가능)
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getTableCellNodeFromLexicalNode } from '@lexical/table';
import {
  COMMAND_PRIORITY_HIGH,
  KEY_BACKSPACE_COMMAND,
  KEY_DELETE_COMMAND,
  KEY_ENTER_COMMAND,
  PASTE_COMMAND,
  $getSelection,
  $isNodeSelection,
} from 'lexical';
import { useEffect } from 'react';

import {
  isTemplateFieldDomTarget,
} from '../utils/DraftTableCellImage';
import { usePolDraftMode } from '../context/EditorModeContext';
import { $isInlineImageNode } from '../nodes/InlineImageNode';
import { $syncTableRowHeightFromCellDom } from '../utils/TableRowFit';

function $removeSelectedTableCellImages(editor) {
  let cellKey = null;
  editor.update(() => {
    const selection = $getSelection();
    if (!$isNodeSelection(selection)) {
      return;
    }
    selection.getNodes().forEach((node) => {
      if (!$isInlineImageNode(node)) {
        return;
      }
      const cell = $getTableCellNodeFromLexicalNode(node);
      if (!cell) {
        return;
      }
      cellKey = cell.getKey();
      node.remove();
    });
  });
  if (cellKey) {
    $syncTableRowHeightFromCellDom(editor, cellKey);
  }
}

function isTableCellImageTarget(target) {
  return (
    target instanceof Element &&
    !!target.closest('.pol-lex-table-cell .pol-lex-inline-image-wrap, td.pol-lex-table-cell .pol-lex-inline-image-wrap')
  );
}

export default function DraftModePlugin() {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }

    const handleDeleteSelectedImage = (event) => {
      if (isTemplateFieldDomTarget(event.target) || isTableCellImageTarget(event.target)) {
        let removed = false;
        editor.getEditorState().read(() => {
          const selection = $getSelection();
          if (!$isNodeSelection(selection)) {
            return;
          }
          removed = selection
            .getNodes()
            .some(
              (node) =>
                $isInlineImageNode(node) && $getTableCellNodeFromLexicalNode(node),
            );
        });
        if (removed) {
          event.preventDefault();
          $removeSelectedTableCellImages(editor);
          return true;
        }
      }
      if (isTemplateFieldDomTarget(event.target)) {
        return false;
      }
      event.preventDefault();
      return true;
    };

    return editor.registerCommand(
      KEY_BACKSPACE_COMMAND,
      handleDeleteSelectedImage,
      COMMAND_PRIORITY_HIGH,
    );
  }, [editor, isDraft]);

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }

    const handleDeleteSelectedImage = (event) => {
      if (isTemplateFieldDomTarget(event.target) || isTableCellImageTarget(event.target)) {
        let removed = false;
        editor.getEditorState().read(() => {
          const selection = $getSelection();
          if (!$isNodeSelection(selection)) {
            return;
          }
          removed = selection
            .getNodes()
            .some(
              (node) =>
                $isInlineImageNode(node) && $getTableCellNodeFromLexicalNode(node),
            );
        });
        if (removed) {
          event.preventDefault();
          $removeSelectedTableCellImages(editor);
          return true;
        }
      }
      if (isTemplateFieldDomTarget(event.target)) {
        return false;
      }
      event.preventDefault();
      return true;
    };

    return editor.registerCommand(
      KEY_DELETE_COMMAND,
      handleDeleteSelectedImage,
      COMMAND_PRIORITY_HIGH,
    );
  }, [editor, isDraft]);

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }

    return editor.registerCommand(
      PASTE_COMMAND,
      (event) => {
        if (isTemplateFieldDomTarget(event.target)) {
          return false;
        }

        event.preventDefault();
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    );
  }, [editor, isDraft]);

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }

    return editor.registerCommand(
      KEY_ENTER_COMMAND,
      (event) => {
        if (isTemplateFieldDomTarget(event.target)) {
          return true;
        }
        return false;
      },
      COMMAND_PRIORITY_HIGH,
    );
  }, [editor, isDraft]);

  return null;
}
