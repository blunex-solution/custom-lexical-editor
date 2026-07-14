/** 기안 멀티텍스트 포커스 중 Lexical 부수 업데이트 지연 */

let activeCount = 0;

export function registerTemplateContentFieldFocus() {
  activeCount += 1;
  return () => {
    activeCount = Math.max(0, activeCount - 1);
  };
}

export function isTemplateContentFieldFocused() {
  return activeCount > 0;
}
