import { fireEvent, render, screen } from "@testing-library/react";
import AvailabilityCalendar from "./AvailabilityCalendar";

test("clearly marks booked nights, available nights, and past dates", () => {
  render(
    <AvailabilityCalendar
      today="2026-11-30"
      unavailableDates={[{ checkIn: "2026-12-01", checkOut: "2026-12-03" }]}
    />,
  );

  expect(screen.getByRole("button", { name: "November 29, 2026, past date" }))
    .toHaveClass("past");
  fireEvent.click(screen.getByRole("button", { name: "Next month" }));

  expect(screen.getByRole("button", { name: "December 1, 2026, booked" }))
    .toHaveClass("booked");
  expect(screen.getByRole("button", { name: "December 2, 2026, booked" }))
    .toHaveClass("booked");
  expect(screen.getByRole("button", { name: "December 3, 2026, available" }))
    .toHaveClass("available");
});
