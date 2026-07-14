import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import { usePolDraftMode } from '../../context/EditorModeContext';

export default function EditableSyncPlugin({ disabled }) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();

  useEffect(() => {
    editor.setEditable(!disabled && !isDraft);
  }, [editor, disabled, isDraft]);

  return null;
}
