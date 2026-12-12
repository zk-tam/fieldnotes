import { useState } from "react";

const number = new Intl.NumberFormat("en-US");

function Setting({
  label,
  options,
  value,
  set,
  unit = "",
}: {
  label: string;
  options: number[];
  value: number;
  set: (value: number) => void;
  unit?: string;
}) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <select
        className="h-11 w-full rounded-md border border-input bg-white px-2 text-base tabular-nums"
        value={value}
        onChange={(event) => set(Number(event.target.value))}
      >
        {options.map((n) => (
          <option key={n} value={n}>
            {number.format(n)}
            {unit}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FanOut() {
  const [viewers, setViewers] = useState(5000);
  const [changes, setChanges] = useState(40);
  const [interval, setIntervalMs] = useState(100);
  // One public scoreboard. Evenly spaced changes, one send per nonempty window.
  const published = Math.min(changes, 1000 / interval);
  const deliveries = viewers * changes;
  const rows = [
    ["Encode per viewer", deliveries, deliveries],
    ["Share each update", changes, deliveries],
    ["Share latest only", published, published * viewers],
  ] as const;

  return (
    <section aria-labelledby="fan-out">
      <h2 id="fan-out">Try it · Fan-out</h2>
      <p>
        Everyone watches the same public leaderboard. Predict what will happen
        to encoding work and network deliveries when the audience grows. Then
        change the inputs.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Setting
          label="Viewers"
          options={[100, 1000, 5000, 20000]}
          value={viewers}
          set={setViewers}
        />
        <Setting
          label="Changes per second"
          options={[10, 40, 100, 500]}
          value={changes}
          set={setChanges}
        />
        <Setting
          label="Refresh interval"
          options={[10, 50, 100, 200, 500]}
          value={interval}
          set={setIntervalMs}
          unit=" ms"
        />
      </div>
      <table className="mt-5 w-full text-right text-sm tabular-nums">
        <caption className="sr-only">
          Estimated work per second for one public leaderboard
        </caption>
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="py-2 text-left font-medium">
              Method
            </th>
            <th scope="col" className="px-2 font-medium">
              Encodes/s
            </th>
            <th scope="col" className="font-medium">
              Deliveries/s
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, encodes, sends]) => (
            <tr key={label} className="border-t">
              <th scope="row" className="py-3 text-left font-normal">
                {label}
              </th>
              <td className="px-2">{number.format(encodes)}</td>
              <td>{number.format(sends)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p aria-live="polite" aria-atomic="true">
        {published < changes
          ? "Publishing only the latest ranking saves " +
            number.format(deliveries - published * viewers) +
            " deliveries per second."
          : "At this rate, each change gets its own refresh. Waiting saves no deliveries."}{" "}
        A change can wait up to {interval} ms for the next refresh.
      </p>
      <p className="meta">
        This model assumes evenly spaced changes, no empty broadcasts and one
        connection per viewer. It excludes network and queue delays. Use it for
        a replaceable display, never for the trade ledger.
      </p>
    </section>
  );
}
