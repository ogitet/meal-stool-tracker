import { useRef, type ReactNode } from "react";
import { useFocusOnOpen } from "@/hooks/useFocusOnOpen";
import { CloseIcon } from "./Icons";

/**
 * 下からのシート。見出しの右に「閉じる」を置く。
 * 開いたらシートにフォーカスを移し、閉じたら元の位置に戻す。Esc で閉じる。
 */
export function Sheet({
  label,
  title,
  className,
  onClose,
  children,
}: {
  /** 読み上げる名前 */
  label: string;
  title: ReactNode;
  /** `sheet` に足すクラス */
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusOnOpen(ref);

  return (
    <>
      {/* 「閉じる」と同じ働きなので、キーボードの移動先からは外す */}
      <button type="button" className="dim" aria-label="閉じる" tabIndex={-1} onClick={onClose} />
      <div
        ref={ref}
        className={className ? `sheet ${className}` : "sheet"}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <div className="sh-hd">
          {title}
          <button type="button" className="ico" aria-label="閉じる" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}
