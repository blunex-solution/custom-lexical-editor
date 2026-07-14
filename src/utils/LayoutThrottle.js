/** 표·이미지 레이아웃 동기화 시 ResizeObserver 루프 완화용 디바운스 */

const rowSyncTimers = new Map();
const imageFitTimers = new Map();
export function debounceTableRowSync(cellKey, fn, delayMs = 32) {
  const prev = rowSyncTimers.get(cellKey);
  if (prev) clearTimeout(prev);
  rowSyncTimers.set(
    cellKey,
    setTimeout(() => {
      rowSyncTimers.delete(cellKey);
      fn();
    }, delayMs)
  );
}

export function debounceImageFit(imageKey, fn, delayMs = 48) {
  const prev = imageFitTimers.get(imageKey);
  if (prev) clearTimeout(prev);
  imageFitTimers.set(
    imageKey,
    setTimeout(() => {
      imageFitTimers.delete(imageKey);
      fn();
    }, delayMs)
  );
}

/** 수동 리사이즈 직전·직후 — 대기 중인 셀 fit이 크기를 되돌리지 않게 */
export function cancelImageFit(imageKey) {
  if (!imageKey) return;
  const prev = imageFitTimers.get(imageKey);
  if (prev) clearTimeout(prev);
  imageFitTimers.delete(imageKey);
}
