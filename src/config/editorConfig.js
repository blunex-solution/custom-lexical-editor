import { EDITOR_NODES } from './nodes';
import { EDITOR_THEME } from './theme';

export const EDITOR_NAMESPACE = 'PolBasic01Lexical';

/**
 * @param {{ disabled?: boolean }} options
 */
export function createEditorConfig({ disabled = false } = {}) {
  return {
    namespace: EDITOR_NAMESPACE,
    theme: EDITOR_THEME,
    editable: !disabled,
    onError: (e) => console.error('[Lexical]', e),
    nodes: EDITOR_NODES,
  };
}
