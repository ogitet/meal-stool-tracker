import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChartIcon, ChevronIcon, MoonIcon, SunIcon } from "@/components/Icons";
import { ErrorRetry } from "@/components/Status";
import { StoolMark } from "@/components/StoolMark";
import { useToast } from "@/components/Toast";
import { setMark } from "@/data/habits";
import { useStoolsInRange } from "@/data/stools";
import { useUserData } from "@/data/UserDataContext";
import { useNav } from "@/hooks/useNav";
import { useSwipe, type SwipeDir } from "@/hooks/useSwipe";
import { useTheme } from "@/hooks/useTheme";
import { useToday } from "@/hooks/useToday";
import {
  formatMonthJa,
  fromKey,
  isDateKey,
  isFuture,
  isSameMonth,
  monthGrid,
  monthRange,
  shiftMonth,
  todayKey,
  toKey,
} from "@/lib/date";
import { dayState, KEEP_ID, marksByDay, QUIT_ID, type ByDay } from "@/lib/items";
import type { DateKey, HabitKind } from "@/lib/types";
import { DaySheet } from "./calendar/DaySheet";
import { Dock } from "./calendar/Dock";

/** 新しく記録するときの項目ID。 */
const NEW_ID: Record<HabitKind, string> = { reduce: QUIT_ID, keep: KEEP_ID };

/**
 * S-02 カレンダー（Structure 12章、Skeleton 12章）。上にツールバー、中央に月、下に記録のリング。
 * 表示する月は URL（?d= その月のいずれかの日）に持ち、便の記録から戻ったときに同じ月を示す。
 */
export function Calendar() {
  const [params, setParams] = useSearchParams();
  const nav = useNav();
  const toast = useToast();
  const { theme, toggle: toggleTheme } = useTheme();
  const { uid, habits } = useUserData();
  const anchorKey = isDateKey(params.get("d") ?? undefined) ? (params.get("d") as DateKey) : todayKey();
  const anchor = useMemo(() => fromKey(anchorKey), [anchorKey]);
  const [retry, setRetry] = useState(0);
  // 月を送った向き。新しい月をその向きから入れる（0 は動きなし）
  const [dir, setDir] = useState<SwipeDir | 0>(0);
  const [sheet, setSheet] = useState<DateKey | null>(null);
  // 表示用の今日。記録する日付は、押した時点の todayKey() で決める（開いたまま日付が変わることがあるため）
  const today = useToday();

  const byDay = useMemo(() => marksByDay(habits.marks, habits.keepIds), [habits.marks, habits.keepIds]);

  // 初版の食事記録を引き継いだら知らせる（Structure Q68）
  useEffect(() => {
    if (habits.migratedDays) toast(`これまでの記録から ${habits.migratedDays}日分を引き継ぎました`);
  }, [habits.migratedDays, toast]);

  /** いまの URL の基準日。描画時の値は、続けて操作すると再描画の前で古いことがあるため使わない。 */
  function currentKey(): DateKey {
    const d = new URLSearchParams(window.location.search).get("d") ?? undefined;
    return isDateKey(d) ? d : todayKey();
  }
  function move(d: DateKey, n: SwipeDir | 0) {
    setDir(n);
    const p = new URLSearchParams(window.location.search);
    p.set("d", d);
    setParams(p, { replace: true });
  }
  function go(n: SwipeDir) {
    move(toKey(shiftMonth(fromKey(currentKey()), n)), n);
  }
  function goToday() {
    const cur = currentKey();
    const now = todayKey();
    move(now, isSameMonth(fromKey(now), fromKey(cur)) ? 0 : now > cur ? 1 : -1);
  }
  const swipe = useSwipe(go);

  /**
   * 記録する・取り消す（Structure 12章）。取り消すときは、その日のその種類の記録（第2版の項目のものも）をすべて消す。
   * 取り消せる知らせを出す（Scope Q53、Structure Q69）。
   */
  function toggle(date: DateKey, kind: HabitKind) {
    const marks = byDay.get(date)?.[kind] ?? [];
    const on = marks.length === 0;
    const write = (v: boolean) => {
      if (v) setMark(uid, date, NEW_ID[kind], true);
      else for (const m of on ? [{ itemId: NEW_ID[kind] }] : marks) setMark(uid, date, m.itemId, false);
    };
    write(on);
    toast(on ? "記録しました" : "取り消しました", {
      label: on ? "取り消す" : "元に戻す",
      onClick: () => (on ? write(false) : marks.forEach((m) => setMark(uid, date, m.itemId, true))),
    });
  }

  return (
    <div className="screen cal-screen">
      <header className="tb">
        <div className="nav">
          <button type="button" className="ico" aria-label="前の月" onClick={() => go(-1)}>
            <ChevronIcon dir="left" />
          </button>
          <h1 className="rng" aria-label={formatMonthJa(anchor)}>
            <span className="num">{anchor.getMonth() + 1}</span>
            <span className="u">月</span>
            <span className="y num">{anchor.getFullYear()}</span>
          </h1>
          <button type="button" className="ico" aria-label="次の月" onClick={() => go(1)}>
            <ChevronIcon dir="right" />
          </button>
        </div>
        <div className="tools">
          <button type="button" className="today" onClick={goToday}>
            今日
          </button>
          <button type="button" className="ico" aria-label="レポート" onClick={() => nav.go("/report", "push")}>
            <ChartIcon />
          </button>
          <button
            type="button"
            className="ico"
            aria-label={theme === "dark" ? "明るい配色にする" : "暗い配色にする"}
            onClick={toggleTheme}
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </header>

      {habits.error ? (
        <div className="main cal">
          <ErrorRetry message={habits.error} onRetry={habits.retry} />
        </div>
      ) : (
        <div className="main cal swipe" {...swipe.handlers}>
          <div
            className={`track${swipe.dx ? " dragging" : ""}`}
            style={swipe.dx ? { transform: `translateX(${swipe.dx * 0.35}px)` } : undefined}
          >
            <div key={`${anchorKey}${retry}`} className={`pager${dir === 1 ? " from-r" : dir === -1 ? " from-l" : ""}`}>
              <MonthView
                anchor={anchor}
                today={today}
                byDay={byDay}
                onOpen={setSheet}
                onRetry={() => setRetry((n) => n + 1)}
              />
            </div>
          </div>
        </div>
      )}

      <Dock
        today={today}
        byDay={byDay}
        onToggle={(kind) => toggle(todayKey(), kind)}
        onStool={() => nav.go(`/stool/new?date=${todayKey()}`, "open")}
      />

      {sheet && (
        <DaySheet
          date={sheet}
          byDay={byDay}
          onToggle={(kind) => toggle(sheet, kind)}
          onClose={() => setSheet(null)}
          onStool={(path) => {
            setSheet(null);
            nav.go(path, "open");
          }}
        />
      )}
    </div>
  );
}

function MonthView({
  anchor,
  today,
  byDay,
  onOpen,
  onRetry,
}: {
  anchor: Date;
  today: DateKey;
  byDay: ByDay;
  onOpen: (date: DateKey) => void;
  onRetry: () => void;
}) {
  const { uid, habits } = useUserData();
  const { start, end } = monthRange(anchor);
  const stools = useStoolsInRange(uid, start, end);
  const shapesBy = useMemo(() => {
    const m = new Map<DateKey, (typeof stools.items)[number]["shape"][]>();
    for (const s of stools.items) m.set(s.date, [...(m.get(s.date) ?? []), s.shape]);
    return m;
  }, [stools.items]);

  if (stools.error) return <ErrorRetry message={stools.error} onRetry={onRetry} />;

  return (
    <>
      <div className="mwd" aria-hidden="true">
        {["月", "火", "水", "木", "金", "土", "日"].map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="mgrid" aria-busy={stools.loading || habits.loading}>
        {monthGrid(anchor).map((d) => {
          const key = toKey(d);
          // 前後の月の日は出さない（Structure 12章）
          if (!isSameMonth(d, anchor)) return <span key={key} className="mc om" aria-hidden="true" />;
          const future = isFuture(key);
          const { eaten, done, clean } = dayState(byDay, key, today, habits.startDate, habits.loading);
          const shapes = shapesBy.get(key) ?? [];
          const count = shapes.length;
          const cls = [
            "mc",
            key === today ? "today" : "",
            future ? "future" : "",
            clean ? "clean" : "",
            eaten ? "eaten" : "",
            done ? "done" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const label = [
            `${d.getMonth() + 1}月${d.getDate()}日`,
            key === today ? "今日" : "",
            clean ? "食べなかった" : "",
            eaten ? "食べた" : "",
            done ? "運動した" : "",
            count ? `便${count}回` : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={key}
              type="button"
              className={cls}
              disabled={future}
              aria-current={key === today ? "date" : undefined}
              aria-label={label}
              onClick={() => onOpen(key)}
            >
              <span className="dd num">{d.getDate()}</span>
              <span className="mm">
                {shapes.slice(0, 3).map((s, i) => (
                  <StoolMark key={i} shape={s} size={8} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
