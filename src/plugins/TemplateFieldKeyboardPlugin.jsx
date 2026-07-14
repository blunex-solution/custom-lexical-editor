/**
 * 양식 필드 input/textarea — Lexical 키보드 명령이 포커스를 빼앗지 않도록 차단
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { mergeRegister } from '@lexical/utils';
import {
  COMMAND_PRIORITY_HIGH,
  KEY_ENTER_COMMAND,
} from 'lexical';
import { useEffect } from 'react';

import { isTemplateFieldDomTarget } from '../utils/DraftTableCellImage';

export default function TemplateFieldKeyboardPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const guardTemplateFieldKeyboard = (event) => {
      if (!isTemplateFieldDomTarget(event.target)) {
        return false;
      }
      if (event.key === 'Enter') {
        const target = event.target;
        if (
          target instanceof HTMLTextAreaElement &&
          target.classList.contains('pol-template-input--content')
        ) {
          return true;
        }
      }
      return false;
    };

    return mergeRegister(
      editor.registerCommand(
        KEY_ENTER_COMMAND,
        guardTemplateFieldKeyboard,
        COMMAND_PRIORITY_HIGH,
      ),
    );
  }, [editor]);

  return null;
}
