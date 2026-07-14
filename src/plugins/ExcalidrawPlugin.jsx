import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { COMMAND_PRIORITY_EDITOR } from 'lexical';
import React, { Suspense, useCallback, useEffect, useState } from 'react';

import { focusEditorIfAppropriate } from '../utils/EditorFocus';
import { OPEN_EXCALIDRAW_MODAL_COMMAND } from '../utils/ExcalidrawCommands';
import { insertExcalidrawNode } from '../utils/LexicalInsertExtras';

const ExcalidrawModal = React.lazy(() => import('../components/ExcalidrawModal'));

export default function ExcalidrawPlugin() {
  const [editor] = useLexicalComposerContext();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    return editor.registerCommand(
      OPEN_EXCALIDRAW_MODAL_COMMAND,
      () => {
        setOpen(true);
        return true;
      },
      COMMAND_PRIORITY_EDITOR
    );
  }, [editor]);

  const handleClose = useCallback(() => setOpen(false), []);

  const handleDelete = useCallback(() => setOpen(false), []);

  const handleSave = useCallback(
    (elements, appState, files) => {
      insertExcalidrawNode(editor, { elements, appState, files });
      setOpen(false);
      focusEditorIfAppropriate(editor);
    },
    [editor]
  );

  if (!open) return null;

  return (
    <Suspense fallback={null}>
      <ExcalidrawModal
        isShown
        initialElements={[]}
        initialAppState={{}}
        initialFiles={{}}
        onClose={handleClose}
        onDelete={handleDelete}
        onSave={handleSave}
        closeOnClickOutside={false}
      />
    </Suspense>
  );
}
