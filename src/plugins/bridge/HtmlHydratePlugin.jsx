import { $generateNodesFromDOM } from '@lexical/html';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $createParagraphNode, $getRoot } from 'lexical';
import { useLayoutEffect, useRef } from 'react';

import { scheduleHydrateEditorMetaAfterHtmlLoad } from '../../utils/EditorMetaHydrate';
import { scheduleFitAllTableImages } from '../../utils/TableImageFit';
import { scheduleHydrateLogoTitleHeaderLayouts, scheduleHydrateLogoTitleHeaderTextStyles } from '../../utils/LogoTitleHeaderLayout';
import { scheduleHydrateInlineTextStyles } from '../../utils/InlineTextStyleSync';
import {
  registerCheckboxFieldSnapshots,
  scheduleHydrateTemplateCheckboxFields,
} from '../../utils/TemplateFieldCheckbox';

export default function HtmlHydratePlugin({ html, skipHydrate }) {
  const [editor] = useLexicalComposerContext();
  const hydratedKeyRef = useRef('');

  useLayoutEffect(() => {
    if (skipHydrate) {
      // EditorState JSON 등 LexicalComposer 초기 상태를 유지 (미리보기·빈 htmlValue)
      return;
    }

    const hydrateKey = `load:${(html || '').trim()}`;
    if (hydratedKeyRef.current === hydrateKey) {
      return;
    }
    hydratedKeyRef.current = hydrateKey;

    editor.update(() => {
      const root = $getRoot();
      root.clear();
      const trimmed = (html || '').trim();
      if (trimmed) {
        try {
          const parser = new DOMParser();
          const doc = parser.parseFromString(
            `<div id="pol-lex-html-wrap">${trimmed}</div>`,
            'text/html',
          );
          const wrap = doc.getElementById('pol-lex-html-wrap');
          if (!wrap) {
            root.append($createParagraphNode());
            return;
          }
          const nodes = $generateNodesFromDOM(editor, wrap) || [];
          if (nodes.length) {
            nodes.forEach((n) => root.append(n));
          } else {
            root.append($createParagraphNode());
          }
        } catch (error) {
          console.error('[HtmlHydratePlugin] HTML hydrate failed', error);
          root.append($createParagraphNode());
        }
      } else {
        root.append($createParagraphNode());
      }
    });
    if (!skipHydrate && (html || '').trim()) {
      registerCheckboxFieldSnapshots(editor, html, { replace: true });
      scheduleHydrateEditorMetaAfterHtmlLoad(editor, html);
      scheduleFitAllTableImages(editor);
      scheduleHydrateLogoTitleHeaderLayouts(editor);
      scheduleHydrateLogoTitleHeaderTextStyles(editor, html);
      scheduleHydrateInlineTextStyles(editor, html);
      scheduleHydrateTemplateCheckboxFields(editor);
    }
  }, [editor, html, skipHydrate]);

  return null;
}
