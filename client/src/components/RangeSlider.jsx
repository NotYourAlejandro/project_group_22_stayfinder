import { useState } from "react";

const THUMB_SIZE = 18;

function RangeLabel({ value, onCommit, label, style, formatValue, step }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const commit = () => {
    setEditing(false);
    const number = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(number)) {
      onCommit(Number((Math.round(number / step) * step).toFixed(6)));
    }
  };

  if (editing) {
    return (
      <input
        className="range-label-input"
        style={style}
        type="number"
        step={step}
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
            event.stopPropagation();
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <button
      type="button"
      className="range-label"
      style={style}
      aria-label={`${label}: ${formatValue(value)}. Click to type a value.`}
      onClick={() => {
        setDraft(String(value));
        setEditing(true);
      }}
    >
      {formatValue(value)}
    </button>
  );
}

function RangeSlider({
  min,
  max,
  value,
  onChange,
  step = 1,
  minimumLabel = "Minimum value",
  maximumLabel = "Maximum value",
  formatValue = (number) => Number(number).toLocaleString(),
}) {
  const [low, high] = value;
  const span = Math.max(max - min, 1);
  const lowPct = ((low - min) / span) * 100;
  const highPct = ((high - min) / span) * 100;

  const clamp = (number) => Math.min(max, Math.max(min, number));
  const setLow = (next) => onChange([Math.min(clamp(next), high), high]);
  const setHigh = (next) => onChange([low, Math.max(clamp(next), low)]);
  const thumbCenter = (pct) => `calc(${pct}% + ${THUMB_SIZE / 2 - (pct * THUMB_SIZE) / 100}px)`;

  const close = highPct - lowPct < 22;
  const mid = Math.min(85, Math.max(15, (lowPct + highPct) / 2));
  const lowLabelStyle = close
    ? { left: thumbCenter(mid), transform: "translateX(calc(-100% - 3px))" }
    : { left: thumbCenter(lowPct), transform: `translateX(-${lowPct}%)` };
  const highLabelStyle = close
    ? { left: thumbCenter(mid), transform: "translateX(3px)" }
    : { left: thumbCenter(highPct), transform: `translateX(-${highPct}%)` };

  return (
    <div className="range-slider">
      <div className="range-slider-labels">
        <RangeLabel
          value={low}
          label={minimumLabel}
          onCommit={setLow}
          style={lowLabelStyle}
          formatValue={formatValue}
          step={step}
        />
        <RangeLabel
          value={high}
          label={maximumLabel}
          onCommit={setHigh}
          style={highLabelStyle}
          formatValue={formatValue}
          step={step}
        />
      </div>

      <div className="range-slider-controls">
        <div className="range-slider-track" />
        <div
          className="range-slider-fill"
          style={{ left: thumbCenter(lowPct), right: `calc(100% - ${thumbCenter(highPct)})` }}
        />
        <input
          type="range"
          aria-label={minimumLabel}
          min={min}
          max={max}
          step={step}
          value={low}
          onChange={(event) => setLow(Number(event.target.value))}
          style={{ zIndex: lowPct > 50 ? 4 : 3 }}
        />
        <input
          type="range"
          aria-label={maximumLabel}
          min={min}
          max={max}
          step={step}
          value={high}
          onChange={(event) => setHigh(Number(event.target.value))}
        />
      </div>

      <div className="range-slider-bounds">
        <span>{formatValue(min)}</span>
        <span>{formatValue(max)}</span>
      </div>
    </div>
  );
}

export default RangeSlider;
