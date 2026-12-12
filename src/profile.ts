import { useSyncExternalStore, type SetStateAction } from "react";
import { books, chapters, memoTemplate, routine } from "./content";

type Profile = {
  done: number[];
  saved: number[];
  books: number[];
  day: Record<string, number[]>;
  memo: string;
  last: number;
  started: boolean;
  large: boolean;
};

const initial: Profile = {
  done: [],
  saved: [],
  books: [],
  day: {},
  memo: memoTemplate,
  last: 0,
  started: false,
  large: false,
};

function indices(values: unknown, length: number): number[] {
  if (!Array.isArray(values)) return [];
  return [
    ...new Set(
      values.filter((i) => Number.isInteger(i) && i >= 0 && i < length),
    ),
  ];
}

function parseProfile(raw: string | null): Profile {
  if (!raw) return initial;
  const data = JSON.parse(raw);
  if (!data || typeof data !== "object") return initial;
  const day = Object.fromEntries(
    Object.entries(data.day ?? {}).map(([date, tasks]) => [
      date,
      indices(tasks, routine.length),
    ]),
  );
  const [last] = indices([data.last], chapters.length);
  return {
    done: indices(data.done, chapters.length),
    saved: indices(data.saved, chapters.length),
    books: indices(data.books, books.length),
    day,
    memo: typeof data.memo === "string" ? data.memo : memoTemplate,
    last: last ?? 0,
    started: last !== undefined && data.started === true,
    large: data.large === true,
  };
}

const serverSnapshot = { user: initial, error: false };
let snapshot = serverSnapshot;
const listeners = new Set<() => void>();
function publish(user: Profile, error: boolean) {
  snapshot = { user, error };
  listeners.forEach((listener) => listener());
}

function refresh() {
  try {
    publish(parseProfile(localStorage.getItem("field")), false);
  } catch {
    publish(snapshot.user, true);
  }
}

function onStorage(event: StorageEvent) {
  if (event.key === "field" || event.key === null) refresh();
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    window.addEventListener("storage", onStorage);
    if (!snapshot.error) refresh();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

export function updateProfile(change: SetStateAction<Profile>) {
  const user = typeof change === "function" ? change(snapshot.user) : change;
  if (user === snapshot.user) return;
  try {
    localStorage.setItem("field", JSON.stringify(user));
    publish(user, false);
  } catch {
    publish(user, true);
  }
}

export function useProfile() {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => serverSnapshot,
  );
}
