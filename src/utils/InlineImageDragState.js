/** 드래그 중인 인라인 이미지 nodeKey (드롭 타깃 판별용) */
let activeInlineImageDragKey = null;

export function setActiveInlineImageDragKey(key) {
  activeInlineImageDragKey = key || null;
}

export function getActiveInlineImageDragKey() {
  return activeInlineImageDragKey;
}
