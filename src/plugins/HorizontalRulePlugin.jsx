/**
 * HorizontalRuleNode 삽입 명령 — @lexical/extension HorizontalRuleExtension 과 동일한 동작
 */
import {
  $createHorizontalRuleNode,
  INSERT_HORIZONTAL_RULE_COMMAND,
} from '@lexical/extension';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $insertNodeToNearestRoot } from '@lexical/utils';
import {
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_EDITOR,
} from 'lexical';
import { useEffect } from 'react';

import { $createPolDoubleDividerNode } from '../nodes/DoubleDividerNode';
import { INSERT_POL_DOUBLE_DIVIDER_COMMAND } from '../utils/HorizontalRuleCommands';

function insertDividerAtSelection(createNode) {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) {
    return false;
  }
  if (selection.focus.getNode() !== null) {
    $insertNodeToNearestRoot(createNode());
  }
  return true;
}

export default function HorizontalRulePlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerCommand(
      INSERT_HORIZONTAL_RULE_COMMAND,
      () => insertDividerAtSelection($createHorizontalRuleNode),
      COMMAND_PRIORITY_EDITOR
    );
  }, [editor]);

  useEffect(() => {
    return editor.registerCommand(
      INSERT_POL_DOUBLE_DIVIDER_COMMAND,
      () => insertDividerAtSelection($createPolDoubleDividerNode),
      COMMAND_PRIORITY_EDITOR
    );
  }, [editor]);

  return null;
}
