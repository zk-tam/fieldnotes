import { useState } from "react";
import { Button } from "@/components/ui/button";

const readings = [
  { time: "08:30", line: -80, elapsed: 30, label: "A gains ground" },
  { time: "08:31", line: -180, elapsed: 31, label: "A falls further behind" },
  { time: "08:30", line: -120, elapsed: 30, label: "No change" },
  { time: "08:38", line: -80, elapsed: 38, label: "The feed misses expiry" },
];
type Direction = "Up" | "Down";
const start = -120;
const stake = 10;
const gross = 19;
const openingBalance = 100;
function settlement(side: Direction, reading: (typeof readings)[number]) {
  if (reading.elapsed > 32)
    return {
      credit: stake,
      why: "The reading is more than two match seconds late. Refund the stake.",
    };
  if (reading.line === start)
    return { credit: stake, why: "The line is unchanged. Refund the stake." };
  const movement = reading.line > start ? "Up" : "Down";
  return movement === side
    ? {
        credit: gross,
        why: movement + " wins. The 19 credits include the original stake.",
      }
    : {
        credit: 0,
        why: movement + " wins. The stake was already debited at entry.",
      };
}

export function MarketReplay() {
  const [side, choose] = useState<Direction>("Up");
  const [scenario, select] = useState(0);
  const [step, advance] = useState(0);
  const reading = readings[scenario];
  // Rebuild the ledger for the chosen trace. Both deliveries refer to the
  // same trade, including when the outcome is a loss with a zero credit.
  const outcomes = new Map<string, ReturnType<typeof settlement>>();
  const events = ["entry", "pause", "expiry", "expiry"].slice(0, step + 1);
  for (const event of events) {
    if (event === "expiry" && !outcomes.has("trade-1")) {
      outcomes.set("trade-1", settlement(side, reading));
    }
  }
  const result = outcomes.get("trade-1");
  const balance = openingBalance - stake + (result?.credit ?? 0);
  return (
    <section className="rehearsal" aria-label="Market replay">
      <strong>Replay one trade</strong>
      <div className="meta mt-1">
        10 credits at 1.90× · 30 seconds · 2 seconds of allowed lateness
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_2fr]">
        <label>
          Direction
          <select
            value={side}
            onChange={(e) => {
              choose(e.target.value as Direction);
              advance(0);
            }}
          >
            <option>Up</option>
            <option>Down</option>
          </select>
        </label>
        <label>
          Next observation after the pause
          <select
            value={scenario}
            onChange={(e) => {
              select(Number(e.target.value));
              advance(0);
            }}
          >
            {readings.map((r, i) => (
              <option value={i} key={r.label}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div aria-live="polite" className="mt-4 tabular-nums">
        <div className="flex flex-wrap justify-between gap-1 border-y py-3 font-medium">
          <span>
            {result
              ? result.credit === stake
                ? "Refunded"
                : "Settled"
              : step
                ? "Paused"
                : "Open"}
          </span>
          <span>Balance · {balance} credits</span>
        </div>
        <ol className="grid gap-2 py-4">
          <li>08:00 · {side} at −120. Debit 10 from 100. Due at 08:30.</li>
          {step >= 1 && (
            <li>
              08:28 · Play pauses for 15 real seconds. Two match seconds remain.
              No credit is due yet.
            </li>
          )}
          {result && (
            <li>
              {reading.time} · Line {String(reading.line).replace("-", "−")}.{" "}
              {result.why}
            </li>
          )}
          {step === 3 && (
            <li>
              After restart · The ledger already has a final result for this
              trade. Replaying the reading adds 0 credits.
            </li>
          )}
        </ol>
      </div>
      <div className="flex flex-wrap gap-2">
        {step < 3 && (
          <Button onClick={() => advance(step + 1)}>
            {
              ["Pause the match", "Resume and settle", "Replay after restart"][
                step
              ]
            }
          </Button>
        )}
        <Button variant="outline" disabled={!step} onClick={() => advance(0)}>
          Reset
        </Button>
      </div>
    </section>
  );
}

type Review = { before: string; question: string; choices: [string, string][] };
export const reviews: Record<string, Review> = {
  message: {
    before: "#Give the recommendation in one breath",
    question: "What would you try first on this trace?",
    choices: [
      [
        "Collect trades for five milliseconds",
        "You give the database a bigger group even when the engine is idle. A lone customer pays five milliseconds for a benefit that may never arrive. Compare quiet traffic with the burst.",
      ],
      [
        "Drain the queue after the current write",
        "At 8 ms all 12 requests are already there. What happens if the next price update sits in the middle of them? Draw the boundary before choosing a maximum group size.",
      ],
      [
        "Run a worker per match",
        "This helps a busy match stop delaying a quiet one. Here every order belongs to the same match. Check whether other matches slow down too before adding coordination across workers.",
      ],
    ],
  },
  scale: {
    before: "#Decide which waits buy you something",
    question: "Which proposal would you take to the migration review?",
    choices: [
      [
        "Move after reducing serial calls",
        "The representative B trace leaves 65 ms. A single additional 115 ms ownership check would erase that margin. Check uncommon branches and recovery before relying on the happy path.",
      ],
      [
        "Keep a writer close to each venue",
        "Now run the same account through both venues during a network interruption. Which writer can approve a withdrawal, and how much can the other one still spend?",
      ],
      [
        "Keep the writer and move only account reads",
        "This may solve the actual complaint. Test how quickly a recent fill appears on the account page. A delayed read can show cash the execution service has already reserved.",
      ],
    ],
  },
  mic: {
    before: "#Which answer can we prove?",
    question: "What does the app do when the first lookup is empty?",
    choices: [
      [
        "Keep checking the original request",
        "This protects against duplicates. If the request never arrived, there may never be a record to find. What can give the customer a final answer?",
      ],
      [
        "Resend the original request unchanged",
        "The customer has edited the ticket. Resending could create the old order for the first time. Confirm whether the customer still wants it and whether the original terms remain valid.",
      ],
      [
        "Resolve the old request before confirming edits",
        "The team needs a way to prevent a delayed request from trading. Ask what happens if the original sender wins that race just before recovery runs.",
      ],
    ],
  },
  compass: {
    before: "#Test the case where the customer got halfway",
    question: "How would you handle a transfer that misses the deadline?",
    choices: [
      [
        "Keep the cash at the destination",
        "The customer can review a fresh order immediately. The combined balance may look unchanged. Show which venue now holds the funds and whether any amount is still reserved.",
      ],
      [
        "Offer to move the cash back",
        "The return trip has its own fee, delay and failure cases. Check for an outstanding order before offering it, then ask the customer to approve a separate transfer.",
      ],
      [
        "Ask for a new placement confirmation",
        "Use the confirmed destination balance when preparing the next ticket. Repeating the entire original workflow could initiate a second transfer.",
      ],
    ],
  },
};
export function Rehearsal({ review }: { review: Review }) {
  const [choice, pick] = useState<number>();
  return (
    <fieldset className="rehearsal">
      <legend className="sr-only">Your decision</legend>
      <strong>{review.question}</strong>
      <div className="mt-3">
        {review.choices.map(([label], i) => (
          <label
            key={label}
            className="flex min-h-11 items-start gap-3 border-t py-3"
          >
            <input
              type="radio"
              className="mt-1 size-4 shrink-0 accent-neutral-900"
              name="decision"
              checked={choice === i}
              onChange={() => pick(i)}
            />
            {label}
          </label>
        ))}
      </div>
      <div role="status">
        {choice !== undefined && (
          <div className="border-t pt-3">{review.choices[choice][1]}</div>
        )}
      </div>
    </fieldset>
  );
}
