import { endOfMonth, startOfMonth } from "date-fns";
import { useMemo, type CSSProperties, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Header } from "@/components/Header";
import { ChevronIcon, CookieIcon, CrownIcon, DumbbellIcon, TrendIcon } from "@/components/Icons";
import { Segment } from "@/components/Segment";
import { ErrorRetry } from "@/components/Status";
import { StoolMark } from "@/components/StoolMark";
import { useStoolsInRange } from "@/data/stools";
import { useUserData } from "@/data/UserDataContext";
import { useNav } from "@/hooks/useNav";
import { useToday } from "@/hooks/useToday";
import { SHAPE_LABEL, SHAPES } from "@/lib/constants";
import { formatMonthJa, fromKey, isDateKey, isSameMonth, shiftMonth, toKey } from "@/lib/date";
import { marksByDay } from "@/lib/items";
import { halfYear, halfYearStart, keepMonth, quitMonth, stoolMonth, type HabitMonth } from "@/lib/report";
import type { DateKey } from "@/lib/types";

type Tab = "month" | "half";
const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"];

/** 先月との差。「+9」「−2」「±0」。 */
function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0";
}

/**
 * S-13 レポート（Scope 11章 F-18、Structure 13章）。「月」と「半年」をタブで切り替える。
 * 表示する月とタブは URL（?d= その月のいずれかの日、?tab=half）に持つ。
 */
export function Report() {
  const nav = useNav();
  const [params, setParams] = useSearchParams();
  const today = useToday();
  const { uid, habits } = useUserData();
  const tab: Tab = params.get("tab") === "half" ? "half" : "month";
  const anchorKey = isDateKey(params.get("d") ?? undefined) ? (params.get("d") as DateKey) : today;
  const anchor = useMemo(() => fromKey(anchorKey), [anchorKey]);
  const isThisMonth = isSameMonth(anchor, fromKey(today));

  function set(next: { d?: DateKey; tab?: Tab }) {
    const p = new URLSearchParams(window.location.search);
    if (next.d) p.set("d", next.d);
    if (next.tab) {
      if (next.tab === "half") p.set("tab", "half");
      else p.delete("tab");
    }
    setParams(p, { replace: true });
  }

  const stools = useStoolsInRange(uid, halfYearStart(anchor), toKey(endOfMonth(anchor)));
  const sets = useMemo(() => {
    const eaten = new Set<DateKey>();
    const done = new Set<DateKey>();
    for (const [d, day] of marksByDay(habits.marks, habits.keepIds)) {
      if (day.reduce.length) eaten.add(d);
      if (day.keep.length) done.add(d);
    }
    return { eaten, done };
  }, [habits.marks, habits.keepIds]);

  const first = startOfMonth(anchor);
  const label =
    tab === "half" ? (
      <>
        <span className="num">{shiftMonth(first, -5).getMonth() + 1}</span>
        <span className="u">月〜</span>
        <span className="num">{anchor.getMonth() + 1}</span>
        <span className="u">月</span>
      </>
    ) : (
      <>
        <span className="num">{anchor.getMonth() + 1}</span>
        <span className="u">月</span>
      </>
    );

  return (
    <div className="screen report">
      <Header
        left={
          <button type="button" className="ico" aria-label="カレンダーに戻る" onClick={() => nav.back("/")}>
            <ChevronIcon dir="left" />
          </button>
        }
        title="レポート"
      />
      <div className="main pad">
        <Segment<Tab>
          label="期間"
          className="rp-tabs"
          options={[
            { value: "month", label: "月" },
            { value: "half", label: "半年" },
          ]}
          value={tab}
          onChange={(v) => v && set({ tab: v })}
        />
        <div className="rp-nav">
          <button
            type="button"
            className="ico"
            aria-label="前の月"
            onClick={() => set({ d: toKey(shiftMonth(first, -1)) })}
          >
            <ChevronIcon dir="left" size={18} />
          </button>
          <h2
            className="rng"
            aria-label={tab === "half" ? `${formatMonthJa(anchor)}までの6か月` : formatMonthJa(anchor)}
          >
            {label}
            <span className="y num">{anchor.getFullYear()}</span>
          </h2>
          <button
            type="button"
            className="ico"
            aria-label="次の月"
            disabled={isThisMonth}
            onClick={() => set({ d: toKey(shiftMonth(first, 1)) })}
          >
            <ChevronIcon dir="right" size={18} />
          </button>
        </div>

        {habits.error ? (
          <ErrorRetry message={habits.error} onRetry={habits.retry} />
        ) : stools.error ? (
          <ErrorRetry message={stools.error} onRetry={() => set({ d: anchorKey })} />
        ) : habits.loading ? (
          <div className="rp-cards" aria-busy="true" />
        ) : tab === "month" ? (
          <MonthTab anchor={anchor} today={today} sets={sets} stools={stools.items} startDate={habits.startDate} />
        ) : (
          <HalfTab anchor={anchor} today={today} sets={sets} stools={stools.items} startDate={habits.startDate} />
        )}
      </div>
    </div>
  );
}

type TabProps = {
  anchor: Date;
  today: DateKey;
  sets: { eaten: Set<DateKey>; done: Set<DateKey> };
  stools: { date: DateKey; shape: (typeof SHAPES)[number] }[];
  startDate: DateKey;
};

const RING = 2 * Math.PI * 26;

function HabitCard({
  title,
  icon,
  m,
  barLabel,
  barKind,
}: {
  title: string;
  icon: ReactNode;
  m: HabitMonth;
  barLabel: string;
  barKind: "eaten" | "done";
}) {
  const ratio = m.of ? m.days / m.of : 0;
  const max = Math.max(5, ...m.byWeekday);
  return (
    <section className="rp-card" aria-label={title}>
      <div className="rp-head">
        <span className="rp-ring" aria-hidden="true">
          <svg width="60" height="60" viewBox="0 0 60 60">
            <circle className="tr" cx="30" cy="30" r="26" />
            <circle
              className="pg"
              cx="30"
              cy="30"
              r="26"
              strokeDasharray={`${(RING * ratio).toFixed(1)} ${RING.toFixed(1)}`}
            />
          </svg>
          <span className="ic">{icon}</span>
        </span>
        <div className="rp-main">
          <p className="rp-big">
            <span className="sr">{`${title} ${m.days}日（${m.of}日のうち）。先月より${signed(m.diff)}日、最長${m.best}日`}</span>
            <span className="num" aria-hidden="true">
              {m.days}
            </span>
            <span className="u" aria-hidden="true">
              日
            </span>
            <span className="of" aria-hidden="true">
              ／ {m.of}日
            </span>
          </p>
          <p className="rp-title">{title}</p>
        </div>
        <div className="rp-side" aria-hidden="true">
          <span className="st">
            <TrendIcon size={14} />
            <span className="num">{signed(m.diff)}</span>
          </span>
          <span className="st">
            <CrownIcon size={14} />
            <span className="num">{m.best}</span>
          </span>
        </div>
      </div>
      <p className="rp-label">{barLabel}</p>
      <div
        className={`rp-week ${barKind}`}
        role="img"
        aria-label={`${barLabel}。${WEEKDAYS.map((w, i) => `${w}曜${m.byWeekday[i]}日`).join("、")}`}
      >
        {m.byWeekday.map((v, i) => (
          <span
            key={i}
            className={v ? "on" : ""}
            style={{ "--h": `${Math.max(2, (v / max) * 34)}px` } as CSSProperties}
          />
        ))}
      </div>
      <div className="rp-wd" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
    </section>
  );
}

function MonthTab({ anchor, today, sets, stools, startDate }: TabProps) {
  const quit = quitMonth(sets.eaten, startDate, today, anchor);
  const keep = keepMonth(sets.done, startDate, today, anchor);
  const s = stoolMonth(stools, anchor);
  return (
    <div className="rp-cards">
      <HabitCard
        title="食べなかった日"
        icon={<CookieIcon size={22} />}
        m={quit}
        barLabel="食べた日の曜日"
        barKind="eaten"
      />
      <HabitCard
        title="運動した日"
        icon={<DumbbellIcon size={22} />}
        m={keep}
        barLabel="運動した日の曜日"
        barKind="done"
      />
      <section className="rp-card" aria-label="便">
        <p className="rp-big">
          <span className="num">{s.count}</span>
          <span className="u">回</span>
          <span className="of">
            {s.days}日{s.days ? `・1日 ${(s.count / s.days).toFixed(1)}回` : ""}
          </span>
          <span className="rp-tag">便</span>
        </p>
        <ShapeShare shapes={s.shapes} />
      </section>
    </div>
  );
}

/** 便の形の内訳（横の帯と凡例）。 */
function ShapeShare({ shapes }: { shapes: number[] }) {
  const total = shapes.reduce((a, b) => a + b, 0);
  return (
    <>
      <div
        className="rp-share"
        role="img"
        aria-label={`形の内訳。${SHAPES.map((sh, i) => `${SHAPE_LABEL[sh]}${shapes[i]}回`).join("、")}`}
      >
        {total === 0 ? (
          <span className="none" />
        ) : (
          SHAPES.map((sh, i) =>
            shapes[i] ? <span key={sh} className={`mk-${sh}`} style={{ flexGrow: shapes[i] }} /> : null,
          )
        )}
      </div>
      <ul className="rp-legend" aria-hidden="true">
        {SHAPES.map((sh, i) => (
          <li key={sh}>
            <StoolMark shape={sh} size={12} />
            {SHAPE_LABEL[sh]}
            <b className="num">{shapes[i]}</b>
          </li>
        ))}
      </ul>
    </>
  );
}

function HalfTab({ anchor, today, sets, stools, startDate }: TabProps) {
  const months = halfYear(sets.eaten, sets.done, stools, startDate, today, anchor);
  const names = months.map((m) => `${fromKey(m.month).getMonth() + 1}月`);
  return (
    <div className="rp-cards">
      <HalfBars
        title="食べなかった日"
        icon={<CookieIcon size={16} />}
        values={months.map((m) => (m.empty ? null : m.clean))}
        partial={months.map((m) => m.partial)}
        names={names}
      />
      <HalfBars
        title="運動した日"
        icon={<DumbbellIcon size={16} />}
        values={months.map((m) => (m.empty ? null : m.done))}
        partial={months.map((m) => m.partial)}
        names={names}
      />
      <section className="rp-card" aria-label="便の形の割合">
        <p className="rp-title2">便の形の割合</p>
        <div
          className="rp-stack"
          role="img"
          aria-label={`便の形の割合。${months
            .map((m, i) => `${names[i]}：${SHAPES.map((sh, k) => `${SHAPE_LABEL[sh]}${m.shapes[k]}回`).join("、")}`)
            .join("。")}`}
        >
          {months.map((m) => (
            <div key={m.month} className="col">
              {m.shapes.some(Boolean) ? (
                SHAPES.map((sh, k) =>
                  m.shapes[k] ? <span key={sh} className={`mk-${sh}`} style={{ flexGrow: m.shapes[k] }} /> : null,
                )
              ) : (
                <span className="none" />
              )}
            </div>
          ))}
        </div>
        <MonthNames names={names} partial={months.map((m) => m.partial)} />
        <ul className="rp-legend" aria-hidden="true">
          {SHAPES.map((sh) => (
            <li key={sh}>
              <StoolMark shape={sh} size={12} />
              {SHAPE_LABEL[sh]}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function MonthNames({ names, partial }: { names: string[]; partial: boolean[] }) {
  return (
    <div className="rp-months" aria-hidden="true">
      {names.map((n, i) => (
        <span key={n}>
          {n}
          {partial[i] && <small>途中</small>}
        </span>
      ))}
    </div>
  );
}

function HalfBars({
  title,
  icon,
  values,
  partial,
  names,
}: {
  title: string;
  icon: ReactNode;
  /** 記録がない月（起点日より前）は null */
  values: (number | null)[];
  partial: boolean[];
  names: string[];
}) {
  return (
    <section className="rp-card" aria-label={title}>
      <p className="rp-title2">
        <span className="ic">{icon}</span>
        {title}
      </p>
      <div
        className="rp-bars"
        role="img"
        aria-label={`${title}。${names.map((n, i) => `${n}${values[i] === null ? "は記録なし" : `${values[i]}日`}${partial[i] ? "（途中）" : ""}`).join("、")}`}
      >
        {values.map((v, i) => (
          <div key={names[i]} className={`col${i === values.length - 1 ? " now" : ""}`}>
            <span className="v num">{v ?? "—"}</span>
            <span className="bx" style={{ "--h": `${Math.round(((v ?? 0) / 31) * 72)}px` } as CSSProperties} />
          </div>
        ))}
      </div>
      <MonthNames names={names} partial={partial} />
    </section>
  );
}
