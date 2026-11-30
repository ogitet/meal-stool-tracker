import { startOfMonth } from "date-fns";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CalendarIcon,
  ChartIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CookieIcon,
  CrownIcon,
  DumbbellIcon,
  FlameIcon,
  MoonIcon,
  SunIcon,
  TrendIcon,
} from "@/components/Icons";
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
import { AMOUNT_LABEL, FEELING_LABEL, SHAPE_LABEL } from "@/lib/constants";
import {
  formatDayJa,
  formatMonthJa,
  formatTime,
  fromKey,
  isDateKey,
  isFuture,
  isSameMonth,
  monthGrid,
  monthRange,
  shiftMonth,
  todayKey,
  toKey,
  weekdayJa,
} from "@/lib/date";
import {
  bestCleanStreak,
  bestDoneStreak,
  cleanLastMonthSoFar,
  cleanStreak,
  cleanThisMonth,
  countLastMonthSoFar,
  countThisMonth,
  doneStreak,
} from "@/lib/habits";
import { KEEP_ID, LABEL, marksByDay, QUIT_ID } from "@/lib/items";
import type { DateKey, HabitKind, Mark } from "@/lib/types";

type ByDay = Map<DateKey, Record<HabitKind, Mark[]>>;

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

/** 日の状態。食べなかった日は起点日以降の過去の日だけ。今日は途中として塗らない（Structure Q66）。 */
function dayState(byDay: ByDay, date: DateKey, today: DateKey, startDate: DateKey, loading: boolean) {
  const day = byDay.get(date);
  const eaten = (day?.reduce.length ?? 0) > 0;
  const done = (day?.keep.length ?? 0) > 0;
  const clean = !loading && !eaten && date >= startDate && date < today;
  return { eaten, done, clean };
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

/** 先月の同じころとの差。「+9」「−2」「±0」。 */
function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0";
}

/** リングの下の数字。意味はアイコンで示し、読み上げはリングのボタンの名前に含める。 */
function Stat({ icon, value }: { icon: ReactNode; value: ReactNode }) {
  return (
    <span className="st">
      {icon}
      <span className="num">{value}</span>
    </span>
  );
}

/**
 * 下の記録のリング（Skeleton 12章、Surface 11章）。リングがそのまま記録のボタンで、中の数字は連続日数。
 * 表示中の月によらず、今日の時点の数字を示す（Structure Q65）。
 */
function Dock({
  today,
  byDay,
  onToggle,
  onStool,
}: {
  today: DateKey;
  byDay: ByDay;
  onToggle: (kind: HabitKind) => void;
  onStool: () => void;
}) {
  const { uid, habits } = useUserData();
  const thisMonth = useStoolsInRange(uid, toKey(startOfMonth(fromKey(today))), today);
  const sets = useMemo(() => {
    const eaten = new Set<DateKey>();
    const done = new Set<DateKey>();
    for (const [d, day] of byDay) {
      if (day.reduce.length) eaten.add(d);
      if (day.keep.length) done.add(d);
    }
    return { eaten, done };
  }, [byDay]);

  if (habits.loading) return <section className="dock" aria-busy="true" />;

  const { eaten, done } = sets;
  const start = habits.startDate;
  const ate = eaten.has(today);
  const did = done.has(today);
  const quit = {
    streak: cleanStreak(eaten, start, today),
    best: bestCleanStreak(eaten, start, today),
    month: cleanThisMonth(eaten, start, today),
    diff: cleanThisMonth(eaten, start, today) - cleanLastMonthSoFar(eaten, start, today),
  };
  const keep = {
    streak: doneStreak(done, today),
    best: bestDoneStreak(done),
    month: countThisMonth(done, today),
    diff: countThisMonth(done, today) - countLastMonthSoFar(done, today),
  };
  const stoolToday = thisMonth.items.filter((s) => s.date === today).length;

  return (
    <section className="dock" aria-label="今日の記録">
      <button
        type="button"
        className={`ring quit${ate ? "" : " on"}`}
        aria-pressed={ate}
        aria-label={`${LABEL.reduce}。連続${quit.streak}日、最長${quit.best}日、今月${quit.month}日、先月の同じころより${signed(quit.diff)}日。${ate ? "今日は食べた。押すと取り消す" : "食べちゃったときに押す"}`}
        onClick={() => onToggle("reduce")}
      >
        <span className="rg">
          <span className="disc">
            <CookieIcon />
            <span className="n">
              <span className="num">{quit.streak}</span>
              <FlameIcon size={14} />
            </span>
          </span>
        </span>
        <span className="nm">{LABEL.reduce}</span>
        <span className="sts">
          <Stat icon={<CrownIcon size={13} />} value={quit.best} />
          <Stat icon={<CalendarIcon size={13} />} value={quit.month} />
          <Stat icon={<TrendIcon size={13} />} value={signed(quit.diff)} />
        </span>
      </button>
      <button
        type="button"
        className={`ring keep${did ? " on" : ""}`}
        aria-pressed={did}
        aria-label={`${LABEL.keep}。連続${keep.streak}日、最長${keep.best}日、今月${keep.month}日、先月の同じころより${signed(keep.diff)}日。${did ? "今日は運動した。押すと取り消す" : "運動したら押す"}`}
        onClick={() => onToggle("keep")}
      >
        <span className="rg">
          <span className="disc">
            <DumbbellIcon />
            <span className="n">
              <span className="num">{keep.streak}</span>
              <FlameIcon size={14} />
            </span>
          </span>
        </span>
        <span className="nm">{LABEL.keep}</span>
        <span className="sts">
          <Stat icon={<CrownIcon size={13} />} value={keep.best} />
          <Stat icon={<CalendarIcon size={13} />} value={keep.month} />
          <Stat icon={<TrendIcon size={13} />} value={signed(keep.diff)} />
        </span>
      </button>
      <button
        type="button"
        className="ring stool"
        aria-label={`${LABEL.stool}。今日${stoolToday}回、今月${thisMonth.items.length}回。便を記録する`}
        onClick={onStool}
      >
        <span className="rg">
          <span className="disc">
            <StoolMark shape="soft" size={24} />
            <span className="n">
              <span className="num">{stoolToday}</span>
              <span className="u">回</span>
            </span>
          </span>
        </span>
        <span className="nm">{LABEL.stool}</span>
        <span className="sts">
          <Stat icon={<CalendarIcon size={13} />} value={thisMonth.items.length} />
        </span>
      </button>
    </section>
  );
}

/** 下からのシート。開いたらシートにフォーカスを移し、閉じたら元の位置に戻す。Esc で閉じる。 */
function Sheet({
  label,
  title,
  onClose,
  children,
}: {
  label: string;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    ref.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  return (
    <>
      {/* 「閉じる」と同じ働きなので、キーボードの移動先からは外す */}
      <button type="button" className="dim" aria-label="閉じる" tabIndex={-1} onClick={onClose} />
      <div
        ref={ref}
        className="sheet day"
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

/** S-03 日別シート。その日の記録・取り消しと、便の一覧（Structure 12章、Skeleton 12章）。 */
function DaySheet({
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
