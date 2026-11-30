import { useEffect, type RefObject } from "react";

/** 開いたら target にフォーカスを移し、閉じたら（アンマウントで）開く前の位置に戻す。シートとダイアログで使う。 */
export function useFocusOnOpen(target: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const opener = document.activeElement;
    target.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [target]);
}
