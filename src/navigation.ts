import { useSyncExternalStore } from "react";
import { chapters, toolsList, books, sources, people } from "./content";

const counts = {
  chapter: chapters.length,
  drill: chapters.length,
  tool: toolsList.length,
  book: books.length,
  source: sources.length,
  speaker: people.length,
};

function getPage() {
  const page = location.hash.slice(1);
  if (["home", "reference", "saved", "reading", "practice"].includes(page))
    return page;
  const match = /^(chapter|drill|tool|book|source|speaker)(0|[1-9]\d*)$/.exec(
    page,
  );
  if (!match || Number(match[2]) >= counts[match[1] as keyof typeof counts])
    return "home";
  return page;
}
function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
export function usePage() {
  return useSyncExternalStore(subscribe, getPage, () => "home");
}

export function isReading(page: string) {
  return /^(reading|book|source|speaker)/.test(page);
}
