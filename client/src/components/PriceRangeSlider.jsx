import { useState } from "react";

const THUMB_SIZE = 18;

function formatPrice(value) {
  return `$${Number(value).toLocaleString()}`;
}

// A price label above a slider thumb. Clicking it swaps in a number box for
// typing an exact value; Enter or blur commits, Escape cancels.
function PriceLabel({ value, onCommit, label, style }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const commit = () => {
    setEditing(false);
    const number = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(number)) onCommit(Math.round(number));
  };

  if (editing) {
    return (
      <input
        className="price-label-input"
        style={style}
        type="number"
        inputMode="numeric"
        aria-label={label}
        value={draft}
        autoFocus
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          } else if (event.key === "Escape") {
            event.stopPropagation(); // cancel the edit without closing the dropdown
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <button
      type="button"
      className="price-label"
      style={style}
      aria-label={`${label}: ${formatPrice(value)}. Click to type a value.`}
      onClick={() => {
        setDraft(String(value));
        setEditing(true);
      }}
    >
      {formatPrice(value)}
    </button>
  );
}

// Two-thumb range slider on a single track, with editable price labels above each thumb.
function PriceRangeSlider({ min, max, value, onChange }) {
  const [low, high] = value;
  const span = Math.max(max - min, 1);
  const lowPct = ((low - min) / span) * 100;
  const highPct = ((high - min) / span) * 100;

  const clamp = (number) => Math.min(max, Math.max(min, number));
  const setLow = (next) => onChange([Math.min(clamp(next), high), high]);
  const setHigh = (next) => onChange([low, Math.max(clamp(next), low)]);

  // Horizontal position of a thumb's center, accounting for the thumb's width.
  const thumbCenter = (pct) => `calc(${pct}% + ${THUMB_SIZE / 2 - (pct * THUMB_SIZE) / 100}px)`;

  // Labels follow their thumbs, shifting so they stay inside the track at the
  // ends; when the thumbs get close they sit side by side around the midpoint.
  const close = highPct - lowPct < 22;
  const mid = Math.min(85, Math.max(15, (lowPct + highPct) / 2));
  const lowLabelStyle = close
    ? { left: thumbCenter(mid), transform: "translateX(calc(-100% - 3px))" }
    : { left: thumbCenter(lowPct), transform: `translateX(-${lowPct}%)` };
  const highLabelStyle = close
    ? { left: thumbCenter(mid), transform: "translateX(3px)" }
    : { left: thumbCenter(highPct), transform: `translateX(-${highPct}%)` };

  return (
    <div className="price-range">
      <div className="price-range-labels">
        <PriceLabel value={low} label="Minimum price" onCommit={setLow} style={lowLabelStyle} />
        <PriceLabel value={high} label="Maximum price" onCommit={setHigh} style={highLabelStyle} />
      </div>

      <div className="price-range-slider">
        <div className="price-range-track" />
        <div className="price-range-fill" style={{ left: thumbCenter(lowPct), right: `calc(100% - ${thumbCenter(highPct)})` }} />
        <input
          type="range"
          aria-label="Minimum price"
          min={min}
          max={max}
          step={1}
          value={low}
          onChange={(event) => setLow(Number(event.target.value))}
          // Keep the low thumb reachable when both thumbs are pushed to the top end.
          style={{ zIndex: lowPct > 50 ? 4 : 3 }}
        />
        <input
          type="range"
          aria-label="Maximum price"
          min={min}
          max={max}
          step={1}
          value={high}
          onChange={(event) => setHigh(Number(event.target.value))}
        />
      </div>

      <div className="price-range-bounds">
        <span>{formatPrice(min)}</span>
        <span>{formatPrice(max)}</span>
      </div>
    </div>
  );
}

export default PriceRangeSlider;
