import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin';
import { AutoLinkPlugin } from '@lexical/react/LexicalAutoLinkPlugin';
import { ClickableLinkPlugin } from '@lexical/react/LexicalClickableLinkPlugin';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { TabIndentationPlugin } from '@lexical/react/LexicalTabIndentationPlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';

import EditorCompositionPlugin from './EditorCompositionPlugin';
import HorizontalRulePlugin from './HorizontalRulePlugin';
import { EDITOR_URL_MATCHER } from './urlMatchers';

/** @lexical/react 기본 플러그인 묶음 */
export default function CoreLexicalPlugins() {
  return (
    <>
      <EditorCompositionPlugin />
      <HistoryPlugin />
      <HorizontalRulePlugin />
      <ListPlugin />
      <CheckListPlugin />
      <LinkPlugin />
      <ClickableLinkPlugin />
      <AutoLinkPlugin matchers={[EDITOR_URL_MATCHER]} />
      <TablePlugin
        hasCellMerge
        hasCellBackgroundColor
        hasHorizontalScroll
        hasNestedTables
      />
      <TabIndentationPlugin maxIndent={7} />
      <MarkdownShortcutPlugin />
    </>
  );
}
