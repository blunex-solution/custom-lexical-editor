import {
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
} from 'lexical';

import { $createTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';
import { $createTableWrapNode } from '../nodes/TableWrapNode';
import { $getApprovalLineWrap, $getApprovalLineWrapMode } from './TemplateApprovalLineBlock';
import { TEMPLATE_FIELD_META_UPDATE_TAG } from './TemplateFieldUpdate';
import {
  DEFAULT_APPROVAL_LINE_BOX_NAME,
  DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
} from './TemplateApprovalLine';

/** @param {import('lexical').LexicalEditor} editor */
export function $insertTemplateApprovalLineField(editor, field) {
  editor.update(() => {
    const node = $createTemplateApprovalLineNode({
      fieldId: field?.id || '',
      boxName: field?.boxName || field?.label || DEFAULT_APPROVAL_LINE_BOX_NAME,
      layoutVariant: field?.layoutVariant,
      maxApprovers: field?.maxApprovers ?? DEFAULT_APPROVAL_LINE_MAX_APPROVERS,
      columnPreset: field?.columnPreset,
    });
    const wrap = $createTableWrapNode('block');
    wrap.append(node);

    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      selection.insertNodes([wrap]);
      return;
    }

    $getRoot().append(wrap);
  });
}

import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';

function $collectApprovalLineNodesInDocumentOrder() {
  /** @type {import('../nodes/TemplateApprovalLineNode').TemplateApprovalLineNode[]} */
  const found = [];

  const walk = (node) => {
    if ($isTemplateApprovalLineNode(node)) {
      found.push(node);
    }
    if ($isElementNode(node)) {
      node.getChildren().forEach(walk);
    }
  };

  $getRoot().getChildren().forEach(walk);
  return found;
}

/** @param {import('lexical').LexicalEditor} editor */
export function $listTemplateApprovalLineFields(editor) {
  /** @type {Array<{ nodeKey: string, fieldId: string, boxName: string, maxApprovers: number }>} */
  const items = [];

  editor.getEditorState().read(() => {
    $collectApprovalLineNodesInDocumentOrder().forEach((node) => {
      items.push({
        nodeKey: node.getKey(),
        fieldId: node.getFieldId(),
        boxName: node.getBoxName(),
        layoutVariant: node.getLayoutVariant(),
        maxApprovers: node.getMaxApprovers(),
        wrapMode: $getApprovalLineWrapMode(node),
      });
    });
  });

  return items;
}

/** @param {import('lexical').LexicalEditor} editor */
export function $reorderTemplateApprovalLineFields(editor, orderedFieldIds) {
  editor.update(() => {
    const nodes = $collectApprovalLineNodesInDocumentOrder();
    if (!nodes.length || !orderedFieldIds?.length) {
      return;
    }

    const nodeMap = new Map(nodes.map((node) => [node.getFieldId(), node]));
    const orderedNodes = orderedFieldIds
      .map((fieldId) => nodeMap.get(fieldId))
      .filter(Boolean);

    if (orderedNodes.length !== nodes.length) {
      return;
    }

    const anchor = orderedNodes[0];
    const anchorBlock = $getApprovalLineWrap(anchor) || anchor;
    const parent = anchorBlock.getParent();
    if (!parent) {
      return;
    }

    const previousSibling = anchorBlock.getPreviousSibling();
    const orderedBlocks = orderedNodes.map(
      (node) => $getApprovalLineWrap(node) || node,
    );
    orderedBlocks.forEach((node) => {
      node.remove();
    });

    let insertAfter = previousSibling;
    orderedBlocks.forEach((node) => {
      if (insertAfter) {
        insertAfter.insertAfter(node);
      } else {
        parent.insertBefore(node, parent.getFirstChild());
      }
      insertAfter = node;
    });
  }, { tag: TEMPLATE_FIELD_META_UPDATE_TAG });
}
