import { useMemo } from "react";
import { keepIdsOf, markId } from "@/lib/items";
import type { DateKey, Mark } from "@/lib/types";
import { accept, pendingIds, store, useStoreVersion } from "./store";

export interface HabitsState {
  marks: Mark[];
  keepIds: ReadonlySet<string>;
  startDate: DateKey;
  loading: boolean;
  error: string | null;
  retry: () => void;
  migratedDays: number | null;
}

const noop = () => {};

/** デモは引き継ぎ済みの状態から始める。記録は第2版の項目（パン・お菓子）のままにして、読み替えを確かめられるようにする。 */
export function useHabits(_uid: string): HabitsState {
  const v = useStoreVersion();
  return useMemo(
    () => ({
      marks: store.marks.map((m) => (pendingIds.has(markId(m.date, m.itemId)) ? { ...m, pending: true } : m)),
      keepIds: keepIdsOf(store.items),
      startDate: store.startDate,
      loading: false,
      error: null,
      retry: noop,
      migratedDays: null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [v],
  );
}

export function setMark(_uid: string, date: DateKey, itemId: string, on: boolean): void {
  const rest = store.marks.filter((m) => !(m.date === date && m.itemId === itemId));
  store.marks = on ? [...rest, { date, itemId }] : rest;
  accept(markId(date, itemId));
}
