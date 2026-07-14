/**
 * 기안 작성 — 헤더 등 LexicalComposer 밖에서 이미지 삽입 API 노출
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import { usePolEditorMode } from '../context/EditorModeContext';
import { pickInsertDraftImage, insertDraftImageFromFile } from '../utils/DraftTableCellImage';

export default function DraftImageInsertPlugin({ actionRef }) {
  const [editor] = useLexicalComposerContext();
  const editorMode = usePolEditorMode();
  const isWriteDraft = editorMode === 'draft';

  useEffect(() => {
    if (!isWriteDraft || !actionRef) {
      return undefined;
    }

    actionRef.current = {
      insertImageFromFile(file) {
        if (file instanceof File) {
          insertDraftImageFromFile(editor, file);
          return;
        }
        pickInsertDraftImage(editor);
      },
    };

    return () => {
      if (actionRef?.current?.insertImageFromFile) {
        actionRef.current = null;
      }
    };
  }, [actionRef, editor, isWriteDraft]);

  return null;
}
