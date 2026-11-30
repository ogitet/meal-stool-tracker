import { CheckIcon, CookieIcon, DumbbellIcon } from "@/components/Icons";
import { Sheet } from "@/components/Sheet";
import { StoolMark } from "@/components/StoolMark";
import { useStoolsInRange } from "@/data/stools";
import { useUserData } from "@/data/UserDataContext";
import { useToday } from "@/hooks/useToday";
import { AMOUNT_LABEL, FEELING_LABEL, SHAPE_LABEL } from "@/lib/constants";
import { formatDayJa, formatTime, fromKey, weekdayJa } from "@/lib/date";
import { dayState, LABEL, type ByDay } from "@/lib/items";
import type { DateKey, HabitKind } from "@/lib/types";

/** S-03 日別シート。その日の記録・取り消しと、便の一覧（Structure 12章、Skeleton 12章）。 */
export function DaySheet({
  date,
  byDay,
  onToggle,
  onClose,
  onStool,
}: {
  date: DateKey;
  byDay: ByDay;
  onToggle: (kind: HabitKind) => void;
  onClose: () => void;
  onStool: (path: string) => void;
}) {
  const { uid, habits } = useUserData();
  const today = useToday();
  const stools = useStoolsInRange(uid, date, date);
  const day = byDay.get(date);
  const { eaten, done, clean } = dayState(byDay, date, today, habits.startDate, habits.loading);
  const pending = [...(day?.reduce ?? []), ...(day?.keep ?? [])].some((m) => m.pending);
  const d = fromKey(date);
  const mark = ["mc", "big", clean ? "clean" : "", eaten ? "eaten" : "", done ? "done" : ""].filter(Boolean).join(" ");

  return (
    <Sheet
      label={formatDayJa(date)}
      className="day"
      onClose={onClose}
      title={
        <div className="sh-t">
          <span className={mark} aria-hidden="true">
            <span className="dd num">{d.getDate()}</span>
          </span>
          <h2>
            <span className="num">{d.getMonth() + 1}</span>月<span className="num">{d.getDate()}</span>日
            <span className="wk">{weekdayJa(d)}</span>
          </h2>
        </div>
      }
    >
      <div className="toggles">
        <button type="button" className="tg reduce" aria-pressed={eaten} onClick={() => onToggle("reduce")}>
          <CookieIcon />
          <span>食べた</span>
          <span className="ck">{eaten && <CheckIcon />}</span>
        </button>
        <button type="button" className="tg keep" aria-pressed={done} onClick={() => onToggle("keep")}>
          <DumbbellIcon />
          <span>運動した</span>
          <span className="ck">{done && <CheckIcon />}</span>
        </button>
      </div>
      {pending && <span className="uns">未同期の記録があります</span>}
      <p className="sh-l">{LABEL.stool}</p>
      {stools.error ? (
        <span className="muted">{stools.error}</span>
      ) : (
        <ul className="dstools">
          {stools.items.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => onStool(`/stool/${s.id}`)}>
                <span className="tm num">{formatTime(s.occurredAt)}</span>
                <StoolMark shape={s.shape} size={18} />
                <span>
                  {[SHAPE_LABEL[s.shape], s.amount && AMOUNT_LABEL[s.amount], s.feeling && FEELING_LABEL[s.feeling]]
                    .filter(Boolean)
                    .join("・")}
                </span>
                {s.pending && <span className="uns">未同期</span>}
                <span className="chev" aria-hidden="true">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn out" onClick={() => onStool(`/stool/new?date=${date}`)}>
        ＋ 便を追加
      </button>
    </Sheet>
  );
}
