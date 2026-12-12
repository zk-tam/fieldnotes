"use client";

import { BookAccess, fullCount, sampleCount, useCopies } from "./library";
import { useProfile, updateProfile } from "./profile";
import { isReading, usePage } from "./navigation";
import { MarketReplay, Rehearsal, reviews } from "./rehearsal";
import { FanOut } from "./fanout";

import { useState, useEffect, useRef, useMemo, Fragment } from "react";
import { Bookmark, Check, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  chapters,
  sources,
  people,
  routine,
  toolsList,
  memoTemplate,
} from "./content";
import {
  ExamplesContext,
  useExamples,
  standardExamples,
  ExampleSettings,
  type Examples,
} from "./examples";
function useUser() {
  return [useProfile().user, updateProfile] as const;
}
const toggle = (a: number[], i: number) =>
  a.includes(i) ? a.filter((n) => n !== i) : [...a, i];
const navigation = {
  home: "Handbook",
  practice: "Practice",
  reading: "Reading",
  saved: "Saved",
};
const toolNotes = [
  "A one-minute checklist for your next conversation.",
  "Write down a decision and what would change your mind.",
  "Rehearse a short introduction for investors.",
];
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/fan[- ]?out/g, "fanout")
    .replace(/[-\s]+/g, " ")
    .trim();
function searchIndex({ chapters, books, prompts, intro }: Examples) {
  return [
    ...chapters.map((c, i) => {
      const review =
        chapters === standardExamples.chapters ? reviews[c[0]] : undefined;
      return [
        c[1],
        "chapter" + i,
        [
          ...c.slice(2),
          review?.question,
          ...(review?.choices.flat() ?? []),
        ].join(" "),
      ];
    }),
    ...toolsList.map((t, i) => [
      t,
      "tool" + i,
      toolNotes[i] + (i === 2 ? " " + intro.join(" ") : ""),
    ]),
    ["Daily practice", "practice", "timer rehearsal " + prompts.join(" ")],
    ["Reading list", "reading", "books essays blogs speakers"],
    ...books.map(([title, author, exercise], i) => [
      title,
      "book" + i,
      author + " " + exercise,
    ]),
    ...sources.map(([title, , description], i) => [
      title,
      "source" + i,
      description,
    ]),
    ...people.map((person, i) => [
      person.split("|")[0] + " · Speaker",
      "speaker" + i,
      person,
    ]),
  ].map(([title, hash, body]) => ({
    title,
    hash,
    text: normalize(
      title + " " + body + (hash === "tool1" ? " " + memoTemplate : ""),
    ),
  }));
}
function Header({
  page,
  onChange,
}: {
  page: string;
  onChange: (value: Examples) => void;
}) {
  const examples = useExamples();
  const targets = useMemo(() => searchIndex(examples), [examples]);

  const [user, set] = useUser();
  const [panel, show] = useState(""),
    [query, search] = useState("");
  const term = normalize(query);
  const matches =
    panel === "search" ? targets.filter(({ text }) => text.includes(term)) : [];
  const runSearch = () => {
    search("");
    show("search");
  };
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        !document.querySelector('[role="dialog"]') &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        runSearch();
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const active = page.startsWith("drill")
    ? "practice"
    : isReading(page)
      ? "reading"
      : Object.hasOwn(navigation, page)
        ? page
        : "home";
  return (
    <header>
      <div className="bar">
        <a className="brand" href="#home">
          Fieldnotes
        </a>
        <nav aria-label="Main">
          {Object.entries(navigation).map(([k, t]) => (
            <a
              key={k}
              href={"#" + k}
              aria-current={active === k ? "page" : undefined}
            >
              {t}
            </a>
          ))}
        </nav>
        <div className="flex items-center">
          {examples !== standardExamples && (
            <Button
              variant="ghost"
              className="text-xs px-2"
              title="Clear personal examples"
              aria-label="Clear personal examples and return to the handbook"
              onClick={() => {
                search("");
                onChange(standardExamples);
              }}
            >
              Personal ×
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label="Search handbook"
            title="Search (Ctrl or ⌘ K)"
            onClick={runSearch}
          >
            <Search className="size-[19px]" strokeWidth={1.8} />
          </Button>
          <Button
            variant="ghost"
            className="size-11 text-[17px] tracking-tight"
            aria-label="Reading settings"
            onClick={() => show("settings")}
          >
            Aa
          </Button>
        </div>
      </div>
      <Dialog
        open={!!panel}
        onOpenChange={(v) => {
          if (!v) {
            show("");
            search("");
          }
        }}
      >
        <DialogContent className="max-h-[82dvh] overflow-y-auto p-5 sm:p-6">
          {panel === "search" ? (
            <>
              <DialogTitle>Search handbook</DialogTitle>
              <DialogDescription className="sr-only">
                Find chapters, references and books.
              </DialogDescription>
              <Input
                autoFocus
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && matches.length) {
                    location.hash = matches[0].hash;
                    show("");
                  }
                }}
                aria-label="Search"
                spellCheck={false}
                autoComplete="off"
                placeholder="Try batching, fan-out or fills"
                className="h-11 text-base md:text-base"
              />
              <div>
                {matches.map(({ title: t, hash: h }) => (
                  <a
                    key={h}
                    className="block py-3 border-b hover:underline"
                    href={"#" + h}
                    onClick={() => show("")}
                  >
                    {t}
                  </a>
                ))}
                {!matches.length && <p>No matches. Try another phrase.</p>}
              </div>
            </>
          ) : (
            <>
              <DialogTitle>Reading settings</DialogTitle>
              <DialogDescription>
                Preferences apply to this browser.
              </DialogDescription>
              <label className="flex gap-3 items-center py-2">
                <Checkbox
                  checked={user.large}
                  onCheckedChange={(v) => set({ ...user, large: v === true })}
                />
                Larger reading text
              </label>
              <Separator />
              <ExampleSettings
                onChange={(value) => {
                  search("");
                  onChange(value);
                }}
              />
              <Separator />
              <h3>Add to Home Screen</h3>
              <p>
                On iPhone, use Share in Safari and choose Add to Home Screen. On
                Android, open Chrome’s menu and choose Install app or Add to
                Home screen.
              </p>
              <h3>Your data</h3>
              <p>
                Bookmarks, progress and your draft stay in this browser. They
                don’t sync across devices. Clearing site data removes them.
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </header>
  );
}
function Save({ i }: { i: number }) {
  const [u, set] = useUser(),
    on = u.saved.includes(i);
  return (
    <Button
      aria-pressed={on}
      aria-label={(on ? "Remove bookmark for " : "Bookmark ") + chapters[i][1]}
      className="size-11 shrink-0 -mr-3"
      variant="ghost"
      onClick={() => set({ ...u, saved: toggle(u.saved, i) })}
    >
      <Bookmark
        className="size-[18px]"
        strokeWidth={1.6}
        color={on ? "currentColor" : "#707070"}
        fill={on ? "currentColor" : "none"}
      />
    </Button>
  );
}
function ChapterList({ ids }: { ids: number[] }) {
  const [u] = useUser();
  return (
    <ol>
      {ids.map((i) => (
        <li className="chapter-row" key={i}>
          <a href={"#chapter" + i}>
            <span className="number">
              {u.done.includes(i) ? (
                <Check aria-label="Complete" size={17} />
              ) : (
                String(i + 1).padStart(2, "0")
              )}
            </span>
            <span>
              <strong>{chapters[i][1]}</strong>
              <small>{chapters[i][2]}</small>
            </span>
          </a>
          <Save i={i} />
        </li>
      ))}
    </ol>
  );
}
function Index({ reference }: { reference: boolean }) {
  const [u] = useUser();
  const n = u.done.length;
  return (
    <section>
      <h1>The CTO Handbook</h1>
      <Tabs
        value={reference ? "reference" : "home"}
        onValueChange={(v) => {
          location.hash = v;
        }}
        className="mt-7 gap-0"
      >
        <div className="flex justify-between items-center gap-1">
          <TabsList aria-label="Handbook sections" className="h-11! p-1">
            <TabsTrigger value="home" className="px-3">
              Chapters
            </TabsTrigger>
            <TabsTrigger value="reference" className="px-3">
              Quick reference
            </TabsTrigger>
          </TabsList>
          {!reference && (
            <span
              className="count"
              aria-label={n + " of " + chapters.length + " chapters complete"}
            >
              {n} / {chapters.length}{" "}
              <span className="hidden sm:inline">complete</span>
            </span>
          )}
        </div>
        <TabsContent value="home" className="mt-5">
          {u.started && n < chapters.length && (
            <a className="link inline-block pb-4" href={"#chapter" + u.last}>
              Resume chapter {u.last + 1}
            </a>
          )}
          <Separator />
          <ChapterList ids={chapters.map((_, i) => i)} />
        </TabsContent>
        <TabsContent value="reference" className="mt-5">
          <Separator />
          {toolsList.map((t, i) => (
            <a key={t} className="entry" href={"#tool" + i}>
              <strong>{t}</strong>
              <small>{toolNotes[i]}</small>
            </a>
          ))}
        </TabsContent>
      </Tabs>
    </section>
  );
}
function Chapter({ i }: { i: number }) {
  const { chapters } = useExamples();
  const [u, set] = useUser(),
    done = u.done.includes(i),
    c = chapters[i];
  const standard = chapters === standardExamples.chapters;
  const review = standard ? reviews[c[0]] : undefined;
  useEffect(() => {
    set((prev) =>
      prev.started && prev.last === i
        ? prev
        : { ...prev, last: i, started: true },
    );
  }, [i, set]);
  function complete() {
    const next = toggle(u.done, i);
    set({
      ...u,
      done: next,
      last: done
        ? i
        : (chapters
            .map((_, offset) => (i + offset + 1) % chapters.length)
            .find((j) => !next.includes(j)) ?? 0),
    });
  }
  return (
    <article>
      <div className="crumb">
        <a href="#home">Handbook</a>
        <span>
          Chapter {i + 1} of {chapters.length}
        </span>
        <Save i={i} />
      </div>
      <h1>{c[1]}</h1>
      {standard && (
        <div className="meta">Design exercise · Illustrative figures</div>
      )}
      {c[4].split("\n").map((s, j) => (
        <Fragment key={j}>
          {review && s === review.before && <Rehearsal review={review} />}
          {standard &&
            c[0] === "layers" &&
            s === "#What I would ask for in the first demo" && <MarketReplay />}
          {s.startsWith("##") ? (
            <h3>{s.slice(2)}</h3>
          ) : s.startsWith("#") ? (
            <h2>{s.slice(1)}</h2>
          ) : s.startsWith(">") ? (
            <blockquote>{s.slice(1)}</blockquote>
          ) : (
            <p>{s.replace(/^-/, "• ")}</p>
          )}
        </Fragment>
      ))}
      {standard && c[0] === "chart" && <FanOut />}
      <Separator className="mt-10" />
      <h3>Try it aloud</h3>
      <p>{c[3]}</p>
      <a className="link" href={"#drill" + i}>
        Practise this question
      </a>
      <div className="flex items-center justify-between flex-wrap gap-3 border-t mt-8 pt-6">
        <Button
          variant={done ? "outline" : "default"}
          aria-pressed={done}
          onClick={complete}
        >
          {done ? "Completed ✓" : "Mark complete"}
        </Button>
        <Button variant="ghost" asChild>
          <a
            href={i === chapters.length - 1 ? "#reading" : "#chapter" + (i + 1)}
          >
            {i === chapters.length - 1 ? "Reading list" : "Next chapter"}
          </a>
        </Button>
      </div>
    </article>
  );
}
function Timer() {
  const [ms, set] = useState(30000),
    [end, until] = useState(0);
  useEffect(() => {
    if (!end) return;
    const tick = setTimeout(
      () => {
        const left = Math.max(0, end - Date.now());
        set(left);
        if (!left) until(0);
      },
      ms % 1000 || 1000,
    );
    return () => clearTimeout(tick);
  }, [end, ms]);
  return (
    <>
      <div
        role="timer"
        className="text-5xl tracking-tight font-medium tabular-nums my-6"
      >
        0:{String(Math.ceil(ms / 1000)).padStart(2, "0")}
      </div>
      <Button
        onClick={() => {
          if (end) {
            set(Math.max(0, end - Date.now()));
            until(0);
          } else {
            set(ms || 30000);
            until(Date.now() + (ms || 30000));
          }
        }}
      >
        {end
          ? "Pause"
          : !ms
            ? "Try again"
            : ms === 30000
              ? "Start timer"
              : "Resume"}
      </Button>
      <Button
        className="ml-2"
        variant="ghost"
        onClick={() => {
          set(30000);
          until(0);
        }}
      >
        Reset
      </Button>
      <div role="status">
        {!ms && (
          <p>
            Did you lead with your answer? Could someone repeat the trade-off?
            Try again without a filler word.
          </p>
        )}
      </div>
    </>
  );
}
function Practice({ i }: { i: number }) {
  const { chapters, prompts } = useExamples();
  const [u, set] = useUser();
  const [now, setNow] = useState(() => new Date());
  const day = now.toDateString();
  const done = u.day[day] || [];
  useEffect(() => {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const refresh = () => setNow(new Date());
    const timer = setTimeout(refresh, midnight.getTime() - Date.now());
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [now]);
  return (
    <article>
      <h1>Daily practice</h1>
      <p className="meta">The 30-second pitch</p>
      <h2 className="mt-2!">{chapters[i]?.[3] || prompts[now.getDay()]}</h2>
      <p>
        Give your recommendation, the main reason and one downside. Stop there.
      </p>
      <Timer />
      <h2>30-minute routine</h2>
      <p className="meta">
        {day} · {done.length} of {routine.length} done
      </p>
      {routine.map((s, j) => (
        <label className="item" key={j}>
          <Checkbox
            checked={done.includes(j)}
            onCheckedChange={() =>
              set({ ...u, day: { ...u.day, [day]: toggle(done, j) } })
            }
          />
          {s.split("|")[0]}
          <span className="meta ml-auto whitespace-nowrap">
            {s.split("|")[1]} min
          </span>
        </label>
      ))}
      <h2>Weekly review</h2>
      <p>
        Pick a decision from this week. Write a one-page memo, then ask a
        teammate what evidence would change their mind.
      </p>
      <Button variant="outline" asChild>
        <a href="#tool1">Write a decision memo</a>
      </Button>
    </article>
  );
}
function Reading() {
  const { books } = useExamples();
  const library = useCopies();
  const [u, set] = useUser();
  const entry = ([t, url, p]: string[], index: number, prefix = "source") => (
    <a
      className="entry"
      key={t}
      id={prefix + index}
      href={"https://" + url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <strong>{t}</strong>
      <small>{p}</small>
    </a>
  );
  return (
    <article>
      <h1>Reading list</h1>
      <p>
        Choose a decision you face this week. Pick the book that helps you make
        it and try the exercise before moving on.
      </p>
      <h2>Books</h2>
      <p className="meta">
        {fullCount > 0 && (
          <>
            {fullCount} full {fullCount === 1 ? "book" : "books"}.{" "}
          </>
        )}
        {sampleCount > 0 && (
          <>
            {sampleCount} PDF {sampleCount === 1 ? "sample" : "samples"}.{" "}
          </>
        )}
        PDFs open here and remember your page. Samples contain selected pages.
        Online readings need a connection.
      </p>
      {library.copies === null && (
        <p role="status">
          Device storage unavailable. PDFs can still be opened for this session.
        </p>
      )}
      {books.map(([t, a, p], i) => (
        <section className="book" key={t} id={"book" + i} tabIndex={-1}>
          <label className="item">
            <Checkbox
              className="mt-1 self-start"
              checked={u.books.includes(i)}
              onCheckedChange={() => set({ ...u, books: toggle(u.books, i) })}
            />
            <span>
              <strong>{t}</strong>
              <small className="mb-2">{a}</small>
              {p}
            </span>
          </label>
          <BookAccess i={i} {...library} />
        </section>
      ))}
      <h2>Essays & engineering blogs</h2>
      {sources.map((source, i) => entry(source, i))}
      <h2>Speakers to study</h2>
      <p>
        Watch five minutes of a long interview. Pause at a difficult question,
        answer it yourself and compare your opening sentence.
      </p>
      {people.map((s, i) => {
        const [t, p] = s.split("|");
        return entry(
          [
            t,
            "www.youtube.com/results?search_query=" +
              encodeURIComponent(t + " long interview"),
            p,
          ],
          i,
          "speaker",
        );
      })}
    </article>
  );
}
function Tool({ i }: { i: number }) {
  const { intro } = useExamples();
  const [u, set] = useUser(),
    [msg, notify] = useState(""),
    field = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(u.memo);
      notify("Copied");
    } catch {
      field.current?.select();
      notify("Use Copy on the selected text");
    }
  }
  return (
    <article>
      <a className="link" href="#reference">
        Quick reference
      </a>
      <h1>{toolsList[i]}</h1>
      {i === 0 ? (
        <>
          <h2>One minute before you speak</h2>
          <p>
            Who needs to decide what? Write your answer in one sentence.
            Identify the strongest objection.
          </p>
          <blockquote>
            I recommend ___ because ___. The downside is ___. I’d change my mind
            if ___. Today I need ___.
          </blockquote>
          <h2>Choose your audience</h2>
          <p>Engineer · What changes, what can fail and who owns recovery?</p>
          <p>
            Founder · What outcome does this unlock and what slips if we do it?
          </p>
          <p>
            Investor · Why does this matter economically? Which assumption is
            still unproven?
          </p>
          <h2>Before you leave</h2>
          <p>
            Repeat the decision, the owner and the date you’ll review the
            evidence.
          </p>
          <a href="#chapter3">Handling pushback</a>
        </>
      ) : i === 2 ? (
        <>
          {intro === standardExamples.intro && (
            <p>
              Use this fictional example as a starting point. Replace the
              customer, the decision and the outcome with your own.
            </p>
          )}
          <h2>Short version</h2>
          <blockquote>{intro[0]}</blockquote>
          <h2>Investor conversation</h2>
          <blockquote>{intro[1]}</blockquote>
          <p>
            Follow with one example of a choice you made, what you gave up and
            what you learned.
          </p>
        </>
      ) : (
        <>
          <p>
            One working draft, saved in this browser. Copy it before reusing it
            for a new decision.
          </p>
          <Textarea
            aria-label="Decision memo"
            spellCheck={false}
            autoComplete="off"
            className="my-5 min-h-[45dvh] p-4 leading-7 md:text-base"
            ref={field}
            value={u.memo}
            onChange={(e) => {
              notify("");
              set({ ...u, memo: e.target.value });
            }}
          />
          <Button disabled={!u.memo.trim()} onClick={copy}>
            Copy memo
          </Button>{" "}
          <span role="status" className="meta">
            {msg}
          </span>
        </>
      )}
    </article>
  );
}
function Page({ page }: { page: string }) {
  const [u] = useUser(),
    i = Number.parseInt(page.replace(/^\D+/, ""), 10);
  if (page.startsWith("chapter")) return <Chapter i={i} />;
  if (page.startsWith("tool")) return <Tool i={i} />;
  if (page === "practice" || page.startsWith("drill"))
    return <Practice i={i} />;
  if (isReading(page)) return <Reading />;
  if (page === "saved")
    return (
      <section>
        <h1>Saved chapters</h1>
        <div className="mt-8">
          {u.saved.length ? (
            <>
              <Separator />
              <ChapterList ids={u.saved} />
            </>
          ) : (
            <>
              <p>Use the bookmark beside a chapter to keep it here.</p>
              <Button className="mt-5" variant="outline" asChild>
                <a href="#home">Browse chapters</a>
              </Button>
            </>
          )}
        </div>
      </section>
    );
  return <Index reference={page === "reference"} />;
}
export default function Handbook() {
  const { user: u, error } = useProfile();
  const page = usePage();
  const [examples, setExamples] = useState(standardExamples);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(console.warn);
  }, []);
  useEffect(() => {
    document.title =
      document.querySelector("h1")?.textContent + " · Fieldnotes";
    const target = document.getElementById(page);
    if (target) {
      target.scrollIntoView();
      target.focus({ preventScroll: true });
    } else {
      window.scrollTo(0, 0);
      if (page !== "home" && page !== "reference") {
        document.querySelector("main")?.focus({ preventScroll: true });
      }
    }
  }, [page]);
  return (
    <ExamplesContext.Provider value={examples}>
      <Header page={page} onChange={setExamples} />
      <main tabIndex={-1} className={u.large ? "large" : ""}>
        {error && (
          <p role="alert">
            Storage unavailable. Changes last this session only.
          </p>
        )}
        <Page
          key={
            isReading(page) ? "reading" : page === "reference" ? "home" : page
          }
          page={page}
        />
      </main>
    </ExamplesContext.Provider>
  );
}
