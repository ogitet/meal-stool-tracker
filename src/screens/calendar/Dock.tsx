import { startOfMonth } from "date-fns";
import { useMemo, type ReactNode } from "react";
import { CalendarIcon, CookieIcon, CrownIcon, DumbbellIcon, FlameIcon, TrendIcon } from "@/components/Icons";
import { StoolMark } from "@/components/StoolMark";
import { useStoolsInRange } from "@/data/stools";
import { useUserData } from "@/data/UserDataContext";
import { fromKey, toKey } from "@/lib/date";
import { keepStats, quitStats, signed, type HabitStats } from "@/lib/habits";
import { daySets, LABEL, type ByDay } from "@/lib/items";
import type { DateKey, HabitKind } from "@/lib/types";

/** リングの下の数字。意味はアイコンで示し、読み上げはリングのボタンの名前に含める。 */
function Stat({ icon, value }: { icon: ReactNode; value: ReactNode }) {
  return (
    <span className="st">
      {icon}
      <span className="num">{value}</span>
    </span>
  );
}

/** やめる・続けるのリング。中の数字は連続日数、下に最長・今月・先月の同じころとの差。 */
function HabitRing({
  cls,
  lit,
  pressed,
  icon,
  stats,
  action,
  onClick,
}: {
  cls: "quit" | "keep";
  /** 輪を塗るか（やめるは食べていない間、続けるは運動したとき） */
  lit: boolean;
  /** 今日の記録があるか */
  pressed: boolean;
  icon: ReactNode;
  stats: HabitStats;
  /** 読み上げの最後に添える、押したときの働き */
  action: string;
  onClick: () => void;
}) {
  const name = LABEL[cls === "quit" ? "reduce" : "keep"];
  return (
    <button
      type="button"
      className={`ring ${cls}${lit ? " on" : ""}`}
      aria-pressed={pressed}
      aria-label={`${name}。連続${stats.streak}日、最長${stats.best}日、今月${stats.month}日、先月の同じころより${signed(stats.diff)}日。${action}`}
      onClick={onClick}
    >
      <span className="rg">
        <span className="disc">
          {icon}
          <span className="n">
            <span className="num">{stats.streak}</span>
            <FlameIcon size={14} />
          </span>
        </span>
      </span>
      <span className="nm">{name}</span>
      <span className="sts">
        <Stat icon={<CrownIcon size={13} />} value={stats.best} />
        <Stat icon={<CalendarIcon size={13} />} value={stats.month} />
        <Stat icon={<TrendIcon size={13} />} value={signed(stats.diff)} />
      </span>
    </button>
  );
}

/**
 * 下の記録のリング（Skeleton 12章、Surface 11章）。リングがそのまま記録のボタンで、中の数字は連続日数。
 * 表示中の月によらず、今日の時点の数字を示す（Structure Q65）。
 */
export function Dock({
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
  const { eaten, done } = useMemo(() => daySets(byDay), [byDay]);

  if (habits.loading) return <section className="dock" aria-busy="true" />;

  const ate = eaten.has(today);
  const did = done.has(today);
  const stoolToday = thisMonth.items.filter((s) => s.date === today).length;

  return (
    <section className="dock" aria-label="今日の記録">
      <HabitRing
        cls="quit"
        lit={!ate}
        pressed={ate}
        icon={<CookieIcon />}
        stats={quitStats(eaten, habits.startDate, today)}
        action={ate ? "今日は食べた。押すと取り消す" : "食べちゃったときに押す"}
        onClick={() => onToggle("reduce")}
      />
      <HabitRing
        cls="keep"
        lit={did}
        pressed={did}
        icon={<DumbbellIcon />}
        stats={keepStats(done, today)}
        action={did ? "今日は運動した。押すと取り消す" : "運動したら押す"}
        onClick={() => onToggle("keep")}
      />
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
