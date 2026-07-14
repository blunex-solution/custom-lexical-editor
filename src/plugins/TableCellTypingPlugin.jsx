/**
 * 표 셀 TableSelection → RangeSelection (키 입력 시에만)
 * 본문 커서/화살표 이동은 Lexical 기본 동작을 그대로 사용한다.
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getTableCellNodeFromLexicalNode,
  $isTableCellNode,
  $isTableSelection,
} from '@lexical/table';
import {
  $getSelection,
  $isParagraphNode,
  $isTextNode,
  COMMAND_PRIORITY_LOW,
  KEY_DOWN_COMMAND,
} from 'lexical';
import { useEffect } from 'react';

import { isTemplateFieldDomTarget } from '../utils/DraftTableCellImage';

function $resolveTableCellFromSelection(selection) {
  const anchorNode = selection.anchor.getNode();
  if ($isTableCellNode(anchorNode)) {
    return anchorNode;
  }
  return $getTableCellNodeFromLexicalNode(anchorNode);
}

function $focusTableCellForTyping(cellNode) {
  if (!$isTableCellNode(cellNode)) return;

  const paragraphs = cellNode.getChildren().filter($isParagraphNode);
  if (!paragraphs.length) return;

  const targetParagraph =
    paragraphs.find((child) => child.getTextContent().length > 0) ||
    paragraphs[0];

  const lastDescendant = targetParagraph.getLastDescendant();
  if ($isTextNode(lastDescendant)) {
    lastDescendant.select();
    return;
  }
  targetParagraph.selectEnd();
}

function isTypingKey(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  if (event.key === 'Enter' || event.key === 'Backspace' || event.key === 'Delete') {
    return true;
  }
  return event.key.length === 1;
}

export default function TableCellTypingPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerCommand(
      KEY_DOWN_COMMAND,
      (event) => {
        if (!isTypingKey(event)) return false;
        if (isTemplateFieldDomTarget(event.target)) {
          return false;
        }
        if (
          event.target instanceof HTMLElement &&
          event.target.closest('.pol-lex-table-block-control')
        ) {
          return false;
        }

        editor.update(() => {
          const selection = $getSelection();
          if (!$isTableSelection(selection)) return;
          if (!selection.anchor.is(selection.focus)) return;

          const cell = $resolveTableCellFromSelection(selection);
          if (cell) {
            $focusTableCellForTyping(cell);
          }
        });
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
  }, [editor]);

  return null;
}
