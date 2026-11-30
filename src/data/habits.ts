import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import { db } from "@/firebase";
import { todayKey } from "@/lib/date";
import { keepIdsOf, marksFromMeals, markId } from "@/lib/items";
import type { DateKey, HabitKind, Mark } from "@/lib/types";
import { queuedWrite } from "./write";

/**
 * やめる・続けるの記録（Scope F-12〜F-16、06-tech 10章・11章）。
 * 記録・設定と、第2版の項目（記録の種類を見分けるため。読むだけ）を1回ずつ購読し、UserDataProvider で全画面に共有する。
 */

function itemsCol(uid: string) {
  return collection(db, "users", uid, "items");
}
function marksCol(uid: string) {
  return collection(db, "users", uid, "marks");
}
function metaDoc(uid: string) {
  return doc(db, "users", uid, "meta", "habits");
}

function kindFromDoc(d: QueryDocumentSnapshot<DocumentData>): { id: string; kind: HabitKind } {
  return { id: d.id, kind: d.data().kind === "keep" ? "keep" : "reduce" };
}

function markFromDoc(d: QueryDocumentSnapshot<DocumentData>): Mark {
  const v = d.data();
  return {
    date: String(v.date),
    itemId: String(v.itemId),
    ...(d.metadata.hasPendingWrites ? { pending: true } : {}),
  };
}

interface Meta {
  startDate: DateKey | null;
  migrated: boolean;
}

export interface HabitsState {
  marks: Mark[];
  /** 続けるに数える項目ID（第2版で続けたいことにした項目を含む）。それ以外の記録は、やめるに数える。 */
  keepIds: ReadonlySet<string>;
  /** 食べなかった日を数え始める日（Scope Q52） */
  startDate: DateKey;
  loading: boolean;
  error: string | null;
  /** 読み込みに失敗したあと、購読し直す。 */
  retry: () => void;
  /** この起動で初版の食事記録から引き継いだ日数（Structure Q68）。引き継がなかったら null。 */
  migratedDays: number | null;
}

export function useHabits(uid: string): HabitsState {
  const [items, setItems] = useState<{ id: string; kind: HabitKind }[] | null>(null);
  const [marks, setMarks] = useState<Mark[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [migratedDays, setMigratedDays] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 購読はエラーで終わるため、再試行では購読を作り直す
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const fail = () => setError("読み込めませんでした");
    let migrating = false;
    const unsubs = [
      // 項目はもう書き込まない（Strategy Q75）。第2版の記録の種類を見分けるために読む
      onSnapshot(itemsCol(uid), (snap) => setItems(snap.docs.map(kindFromDoc)), fail),
      onSnapshot(marksCol(uid), { includeMetadataChanges: true }, (snap) => setMarks(snap.docs.map(markFromDoc)), fail),
      // 端末の保存分からサーバーの内容に切り替わったときにも呼ばれるよう、メタデータの変化も受け取る
      onSnapshot(
        metaDoc(uid),
        { includeMetadataChanges: true },
        (snap) => {
          const v = snap.data();
          const m: Meta = {
            startDate: typeof v?.startDate === "string" ? v.startDate : null,
            migrated: v?.migrated === true,
          };
          setMeta(m);
          // 引き継ぎはサーバーの内容を見てから1回だけ行う。オフラインなら次の起動に回す（Structure 7章）
          if (!m.migrated && !snap.metadata.fromCache && !migrating) {
            migrating = true;
            migrate(uid).then(
              (days) => days > 0 && setMigratedDays(days),
              () => {
                migrating = false;
              },
            );
          }
        },
        fail,
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [uid, attempt]);

  return useMemo(() => {
    const list = marks ?? [];
    // 起点日がまだ決まっていない（引き継ぐ前、オフライン）ときは、最も古い記録の日か今日を使う
    const earliest = list.reduce<DateKey | null>((m, x) => (m === null || x.date < m ? x.date : m), null);
    return {
      marks: list,
      keepIds: keepIdsOf(items ?? []),
      startDate: meta?.startDate ?? earliest ?? todayKey(),
      loading: (items === null || marks === null || meta === null) && error === null,
      error,
      retry,
      migratedDays,
    };
  }, [items, marks, meta, error, retry, migratedDays]);
}

/**
 * 初版の食事記録の引き継ぎ（Scope F-16、06-tech 10章）。サーバーから読めないときは例外になり、次の起動で再び試す。
 * 記録と設定を1回の一括書き込みで保存し、途中で失敗しても半端な状態を残さない。引き継いだ日数を返す。
 */
async function migrate(uid: string): Promise<number> {
  const [meals, bread, sweets] = await Promise.all([
    getDocsFromServer(collection(db, "users", uid, "meals")),
    getDocsFromServer(query(collection(db, "users", uid, "categories"), where("name", "==", "パン"))),
    getDocsFromServer(query(collection(db, "users", uid, "categories"), where("group", "==", "sweets"))),
  ]);
  const { marks, startDate } = marksFromMeals(
    meals.docs.map((d) => {
      const v = d.data();
      return { date: String(v.date), categoryIds: Array.isArray(v.categoryIds) ? v.categoryIds.map(String) : [] };
    }),
    new Set(["staple_bread", ...bread.docs.map((d) => d.id)]),
    new Set(sweets.docs.map((d) => d.id)),
  );
  const batch = writeBatch(db);
  for (const m of marks) {
    batch.set(doc(marksCol(uid), markId(m.date, m.itemId)), { ...m, createdAt: serverTimestamp() });
  }
  batch.set(metaDoc(uid), { startDate: startDate ?? todayKey(), migrated: true });
  queuedWrite(() => batch.commit());
  return new Set(marks.map((m) => m.date)).size;
}

/** 押す（on）・取り消す。押す＝文書の作成、取り消す＝削除（06-tech Q72）。 */
export function setMark(uid: string, date: DateKey, itemId: string, on: boolean): void {
  const ref = doc(marksCol(uid), markId(date, itemId));
  queuedWrite(() => (on ? setDoc(ref, { date, itemId, createdAt: serverTimestamp() }) : deleteDoc(ref)));
}
