/**
 * 로고+제목 헤더 — 문서 로드 시 그리드 열 너비를 로고 영역에 맞춤
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import {
  bindLogoTitleLayoutPersistFlush,
  syncAllLogoTitleHeaderLayouts,
} from '../utils/LogoTitleHeaderLayout';

export default function LogoTitleHeaderLayoutPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const run = () => {
      const root = editor.getRootElement();
      if (root) {
        syncAllLogoTitleHeaderLayouts(root);
      }
    };

    queueMicrotask(run);

    const removePersistFlush = bindLogoTitleLayoutPersistFlush(editor);
    const removeRootListener = editor.registerRootListener((rootElement) => {
      if (rootElement) {
        queueMicrotask(run);
      }
    });

    return () => {
      removePersistFlush();
      removeRootListener();
    };
  }, [editor]);

  return null;
}
