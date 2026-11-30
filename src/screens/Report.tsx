import { Header } from "@/components/Header";
import { ChevronIcon } from "@/components/Icons";
import { useNav } from "@/hooks/useNav";

/** S-13 レポート。今は入口だけを置き、中身は後で決める（Scope F-18、Q78）。 */
export function Report() {
  const nav = useNav();
  return (
    <div className="screen">
      <Header
        left={
          <button type="button" className="lnk" aria-label="カレンダーに戻る" onClick={() => nav.back("/")}>
            <ChevronIcon dir="left" />
          </button>
        }
        title="レポート"
      />
      <div className="paper">
        <div className="main pad">
          <p className="empty">レポートは準備中です。</p>
        </div>
      </div>
    </div>
  );
}
