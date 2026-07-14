/** EditorState·HTML 복원 중 — 삽입 전용 플러그인이 크기를 덮어쓰지 않도록 */

let hydratingFromSaved = false;

export function startHydratingFromSaved() {
  hydratingFromSaved = true;
}

export function finishHydratingFromSaved() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      hydratingFromSaved = false;
    });
  });
}

export function isHydratingFromSaved() {
  return hydratingFromSaved;
}
