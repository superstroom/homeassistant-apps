import type { CSSProperties } from "react";

export function money(
  value: number,
  digits = Number(value.toFixed(2)) === value ? 2 : 4,
) {
  return `${value < 0 ? "-" : ""}€${Math.abs(value).toFixed(digits)}`;
}

type Point = { start: number; end: number; price: number; label: string };

export function PriceExtrema({
  points,
  start,
  end,
  x,
  y,
}: {
  points: Point[];
  start: number;
  end: number;
  x: (time: number) => number;
  y: (price: number) => number;
}) {
  let low;
  let high;
  for (const point of points) {
    if (point.start < start || point.start >= end) continue;
    if (!low || point.price < low.price) low = point;
    if (!high || point.price > high.price) high = point;
  }
  if (!low || !high) return null;
  const label = (point: Point, kind: "low" | "high", value: string) => {
    const middle = point.start + (point.end - point.start) / 2;
    const style = {
      "--point-x": `${x(middle)}%`,
      "--point-y": `${y(point.price)}%`,
      "--day-start": `${x(start)}%`,
      "--day-end": `${x(end)}%`,
    };
    return (
      <div
        className={`price-extreme price-extreme-${kind}`}
        style={style as CSSProperties}
      >
        <span className="price-extreme-dot" aria-hidden="true" />
        <span
          className="price-extreme-value"
          aria-label={`${point.label}, ${value} per kWh`}
        >
          {value}
        </span>
      </div>
    );
  };
  return low.price === high.price ? (
    label(low, "high", `Min / Max ${money(low.price)}`)
  ) : (
    <>
      {label(high, "high", `Max ${money(high.price)}`)}
      {label(low, "low", `Min ${money(low.price)}`)}
    </>
  );
}
