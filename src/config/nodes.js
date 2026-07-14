import { CodeHighlightNode, CodeNode } from '@lexical/code';
import { HorizontalRuleNode } from '@lexical/extension';
import { AutoLinkNode, LinkNode } from '@lexical/link';
import { ListItemNode, ListNode } from '@lexical/list';
import { MarkNode } from '@lexical/mark';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';
import { TableCellNode, TableNode, TableRowNode } from '@lexical/table';

import { PolDoubleDividerNode } from '../nodes/DoubleDividerNode';
import { ExcalidrawNode } from '../nodes/ExcalidrawNode';
import { InlineImageNode } from '../nodes/InlineImageNode';
import { LayoutContainerNode } from '../nodes/LayoutContainerNode';
import { LayoutItemNode } from '../nodes/LayoutItemNode';
import { TableFlexRowNode } from '../nodes/TableFlexRowNode';
import { TableWrapNode } from '../nodes/TableWrapNode';
import { TemplateAutoFieldNode } from '../nodes/TemplateAutoFieldNode';
import { TemplateCheckboxFieldNode } from '../nodes/TemplateCheckboxFieldNode';
import { TemplateInputFieldNode } from '../nodes/TemplateInputFieldNode';
import { TemplateRadioFieldNode } from '../nodes/TemplateRadioFieldNode';
import { TemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';

/** PolBasic01 LexicalComposer `nodes` 등록 목록 */
export const EDITOR_NODES = [
  HeadingNode,
  QuoteNode,
  ListNode,
  ListItemNode,
  LinkNode,
  AutoLinkNode,
  CodeNode,
  CodeHighlightNode,
  TableNode,
  TableCellNode,
  TableRowNode,
  MarkNode,
  HorizontalRuleNode,
  PolDoubleDividerNode,
  ExcalidrawNode,
  InlineImageNode,
  LayoutContainerNode,
  LayoutItemNode,
  TableWrapNode,
  TableFlexRowNode,
  TemplateAutoFieldNode,
  TemplateCheckboxFieldNode,
  TemplateInputFieldNode,
  TemplateRadioFieldNode,
  TemplateApprovalLineNode,
];
