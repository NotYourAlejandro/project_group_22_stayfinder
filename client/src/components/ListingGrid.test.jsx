import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ListingGrid from "./ListingGrid";

function renderListings(listings) {
  return render(
    <MemoryRouter>
      <ListingGrid listings={listings} />
    </MemoryRouter>,
  );
}

test("shows the average property rating and review count on a card", () => {
  renderListings([
    {
      id: 1,
      name: "Rated stay",
      price: 120,
      location: "Portland",
      propertySize: 900,
      bedCount: 2,
      bathCount: 1,
      reviews: [{ rating: 4 }, { rating: 5 }],
    },
  ]);

  expect(screen.getByLabelText("Rated 4.5 out of 5 from 2 reviews")).toBeInTheDocument();
  expect(screen.getByText("· 2 reviews")).toBeInTheDocument();
  expect(screen.getByText("900 sq ft · 2 beds · 1 bath")).toBeInTheDocument();
});

test("marks a property without reviews as new", () => {
  renderListings([
    {
      id: 2,
      name: "New stay",
      price: 100,
      location: "Austin",
    },
  ]);

  expect(screen.getByLabelText("No reviews yet")).toBeInTheDocument();
  expect(screen.getByText("New")).toBeInTheDocument();
});

test("shows the next available date on listing cards", () => {
  const formattedDate = new Date("2026-12-02T00:00:00").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  renderListings([
    {
      id: 3,
      name: "Available stay",
      price: 180,
      location: "Bend",
      nextAvailableDate: "2026-12-02",
    },
  ]);

  expect(screen.getByText(`Available from ${formattedDate}`)).toBeInTheDocument();
});
