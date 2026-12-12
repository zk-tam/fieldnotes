import { createContext, useContext, useRef, useState } from "react";
import { chapters, books, prompts, intro } from "./content";
import { Button } from "@/components/ui/button";

export const standardExamples = { chapters, books, prompts, intro };
export type Examples = typeof standardExamples;
export const ExamplesContext = createContext(standardExamples);
export function useExamples() {
  return useContext(ExamplesContext);
}

// Allow only plain text. Keep the chapter IDs, headings, links and book titles
// in the app so a local file cannot change navigation or storage keys.
function strings(value: unknown, length: number): string[] {
  if (
    !Array.isArray(value) ||
    value.length !== length ||
    !value.every((v) => typeof v === "string" && v.trim())
  ) {
    throw new Error("Invalid text");
  }
  return value;
}

function parseExamples(text: string): Examples {
  const pack = JSON.parse(text);
  if (
    pack?.version !== 1 ||
    !Array.isArray(pack.chapters) ||
    pack.chapters.length !== chapters.length
  ) {
    throw new Error("Invalid edition");
  }
  const exercises = strings(pack.exercises, books.length);
  return {
    intro: strings(pack.intro, intro.length),
    prompts: strings(pack.prompts, prompts.length),
    books: books.map(([title, author], i) => [title, author, exercises[i]]),
    chapters: chapters.map(([id, title, description], i) => {
      const entry = pack.chapters[i];
      if (entry?.id !== id) throw new Error("Unexpected chapter");
      return [
        id,
        title,
        description,
        ...strings([entry.question, entry.body], 2),
      ];
    }),
  };
}

function downloadTemplate() {
  const template = {
    version: 1,
    intro,
    prompts,
    chapters: chapters.map(([id, , , question, body]) => ({
      id,
      question,
      body,
    })),
    exercises: books.map((book) => book[2]),
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(template, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "handbook.private.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExampleSettings({
  onChange,
}: {
  onChange: (value: Examples) => void;
}) {
  const personal = useExamples() !== standardExamples;
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  async function load(file: File) {
    setLoading(true);
    setError(false);
    try {
      if (file.size > 256 * 1024) throw new Error("File too large");
      onChange(parseExamples(await file.text()));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="grid gap-2">
      <h3>Personal examples</h3>
      <p className="text-sm text-muted-foreground">
        {personal
          ? "Your chapters, prompts, exercises and introductions are active in this tab."
          : "Load a Fieldnotes JSON file to practise with your own examples."}{" "}
        The app reads the file locally. Reloading clears the examples. Your memo
        and progress stay saved.
      </p>
      {personal ? (
        <Button variant="outline" onClick={() => onChange(standardExamples)}>
          Clear personal examples
        </Button>
      ) : (
        <>
          <input
            ref={input}
            hidden
            type="file"
            accept=".json,application/json"
            aria-label="Personal examples file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void load(file);
            }}
          />
          <Button
            variant="outline"
            disabled={loading}
            onClick={() => input.current?.click()}
          >
            Load personal examples
          </Button>
          <Button variant="ghost" onClick={downloadTemplate}>
            Download editable template
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm">
          Choose a valid Fieldnotes examples file up to 256 KB.
        </p>
      )}
    </section>
  );
}
