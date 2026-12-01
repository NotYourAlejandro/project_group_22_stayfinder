import { useState } from "react";

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isBookedNight(date, unavailableDates) {
  return unavailableDates.some((range) => date >= range.checkIn && date < range.checkOut);
}

function AvailabilityCalendar({
  unavailableDates = [],
  today = getLocalDateString(),
  checkIn = "",
  checkOut = "",
  onSelectDate,
}) {
  const [displayMonth, setDisplayMonth] = useState(() => {
    const currentDate = today ? new Date(`${today}T00:00:00`) : new Date();
    return new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  });
  const monthLabel = displayMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const firstDay = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), 1);
  const dayCount = new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0).getDate();
  const cellCount = Math.ceil((firstDay.getDay() + dayCount) / 7) * 7;
  const dates = Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(
      displayMonth.getFullYear(),
      displayMonth.getMonth(),
      index - firstDay.getDay() + 1,
    );
    return date.getMonth() === displayMonth.getMonth() ? date : null;
  });
  const weeks = Array.from({ length: cellCount / 7 }, (_, index) =>
    dates.slice(index * 7, index * 7 + 7),
  );

  const changeMonth = (amount) => {
    setDisplayMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  return (
    <section className="availability-calendar" aria-label="Listing availability">
      <div className="availability-calendar-heading">
        <h4>Availability</h4>
        <div className="availability-calendar-navigation">
          <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>
            &lsaquo;
          </button>
          <strong aria-live="polite">{monthLabel}</strong>
          <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}>
            &rsaquo;
          </button>
        </div>
      </div>

      <p className="availability-calendar-instructions">
        {!checkIn || checkOut
          ? "Click an available day to choose check-in, then choose check-out."
          : "Choose a later day for check-out."}
      </p>

      <div className="availability-legend" aria-label="Calendar key">
        <span><i className="availability-key available" /> Available</span>
        <span><i className="availability-key booked" /> Booked</span>
        <span><i className="availability-key past" /> Past</span>
      </div>

      <div className="availability-calendar-grid" role="group" aria-label={`Availability for ${monthLabel}`}>
        <div className="availability-calendar-week">
          {weekDays.map((day) => (
            <span className="availability-weekday" key={day}>{day}</span>
          ))}
        </div>
        {weeks.map((week, weekIndex) => (
          <div className="availability-calendar-week" key={weekIndex}>
            {week.map((date, dateIndex) => {
              if (!date) {
                return <span className="availability-day empty" aria-hidden="true" key={dateIndex} />;
              }

              const dateString = getLocalDateString(date);
              const status = dateString < today
                ? "past"
                : isBookedNight(dateString, unavailableDates)
                  ? "booked"
                  : "available";
              const statusLabel = status === "booked"
                ? "booked"
                : status === "available"
                  ? "available"
                  : "past date";
              const dateLabel = date.toLocaleDateString(undefined, {
                month: "long",
                day: "numeric",
                year: "numeric",
              });
              const isSelectedStart = dateString === checkIn;
              const isSelectedEnd = dateString === checkOut;
              const isSelectedStayNight = Boolean(
                checkIn && checkOut && dateString > checkIn && dateString < checkOut,
              );
              const needsNewStart = !checkIn || Boolean(checkOut) || dateString <= checkIn;
              const overlapsSelectedRange = Boolean(
                checkIn && !checkOut && dateString > checkIn &&
                unavailableDates.some((range) => checkIn < range.checkOut && dateString > range.checkIn),
              );
              const disabled = dateString < today ||
                (needsNewStart && status === "booked") ||
                (overlapsSelectedRange && status === "booked");
              const selectionLabel = isSelectedStart
                ? "selected check-in"
                : isSelectedEnd
                  ? "selected check-out"
                  : isSelectedStayNight
                    ? "within selected stay"
                    : "";

              return (
                <button
                  type="button"
                  className={[
                    "availability-day",
                    status,
                    dateString === today ? "today" : "",
                    isSelectedStart ? "selected-start" : "",
                    isSelectedEnd ? "selected-end" : "",
                    isSelectedStayNight ? "selected-stay-night" : "",
                  ].filter(Boolean).join(" ")}
                  aria-label={`${dateLabel}, ${statusLabel}${selectionLabel ? `, ${selectionLabel}` : ""}`}
                  aria-current={dateString === today ? "date" : undefined}
                  aria-pressed={Boolean(isSelectedStart || isSelectedEnd || isSelectedStayNight)}
                  disabled={disabled}
                  onClick={() => onSelectDate?.(dateString)}
                  key={dateIndex}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

export default AvailabilityCalendar;
