import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 한글 등 IME 조합 중 controlled input/value 동기화로 글자가 쪼개지는 현상 방지
 * @param {string} externalValue
 * @param {(nextValue: string) => void} onCommit
 */
export function useImeSafeControlledValue(externalValue, onCommit) {
  const [displayValue, setDisplayValue] = useState(() =>
    String(externalValue ?? ''),
  );
  const isComposingRef = useRef(false);

  useEffect(() => {
    if (!isComposingRef.current) {
      setDisplayValue(String(externalValue ?? ''));
    }
  }, [externalValue]);

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(
    (event) => {
      isComposingRef.current = false;
      const nextValue = event.currentTarget.value;
      setDisplayValue(nextValue);
      onCommit(nextValue);
    },
    [onCommit],
  );

  const handleChange = useCallback(
    (event) => {
      const nextValue = event.target.value;
      setDisplayValue(nextValue);
      if (!isComposingRef.current) {
        onCommit(nextValue);
      }
    },
    [onCommit],
  );

  return {
    value: displayValue,
    onChange: handleChange,
    onCompositionStart: handleCompositionStart,
    onCompositionEnd: handleCompositionEnd,
  };
}
