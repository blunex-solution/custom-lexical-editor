/**
 * 결재선 — 본문 직속 노드를 표와 동일한 TableWrapNode(block)로 감쌈
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import { usePolDraftMode } from '../context/EditorModeContext';
import { $ensureTemplateApprovalLineWrapped } from '../utils/TemplateApprovalLineBlock';
import { isApplyingTemplateFieldMetaUpdate } from '../utils/TemplateFieldUpdate';
import { TemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';

export default function TemplateApprovalLineWrapPlugin() {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();

  useEffect(() => {
    if (isDraft) {
      return undefined;
    }

    return editor.registerNodeTransform(TemplateApprovalLineNode, (node) => {
      if (isApplyingTemplateFieldMetaUpdate()) {
        return;
      }
      $ensureTemplateApprovalLineWrapped(node, 'block');
    });
  }, [editor, isDraft]);

  return null;
}
