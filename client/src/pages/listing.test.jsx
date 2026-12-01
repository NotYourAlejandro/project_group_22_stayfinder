import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import Listing from "./listing";

const listing = {
  id: 1,
  name: "Lakeside cabin",
  description: "A quiet place by the lake.",
  price: 175,
  location: "Bend, OR",
  propertySize: 900,
  bedCount: 2,
  bathCount: 1,
  reviews: [],
  images: [],
  amenities: [],
  unavailableDates: [],
  owner: { id: 3, firstName: "Host", lastName: "User" },
  ratingSummary: { propertyRating: null, hostRating: null, amenityRatings: {} },
};

const guest = { id: 2, username: "guest" };

beforeEach(() => {
  global.fetch = jest.fn((url, options = {}) => {
    if (url === "/api/auth/me") {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ user: guest }),
      });
    }

    if (url === "/api/listings/1/bookings" && options.method === "POST") {
      const { checkIn, checkOut } = JSON.parse(options.body);
      const nights = (
        Date.parse(`${checkOut}T00:00:00.000Z`) -
        Date.parse(`${checkIn}T00:00:00.000Z`)
      ) / (24 * 60 * 60 * 1000);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          booking: { checkIn, checkOut, nights, totalPrice: nights * listing.price },
        }),
      });
    }

    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(listing),
    });
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

function renderListing() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/listings/1"]}>
        <Routes>
          <Route path="/listings/:id" element={<Listing />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateLabel(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function ensureMonthVisible(dateString) {
  const monthLabel = new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  if (!screen.queryByText(monthLabel)) {
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
  }
}

function clickAvailableDate(dateString) {
  ensureMonthVisible(dateString);
  fireEvent.click(screen.getByRole("button", {
    name: `${dateLabel(dateString)}, available`,
  }));
}

test("shows property size, bedroom, and bathroom details", async () => {
  renderListing();

  expect(await screen.findByText("900 sq ft")).toBeInTheDocument();
  expect(screen.getByText("Bedrooms").parentElement).toHaveTextContent("2");
  expect(screen.getByText("Bathrooms").parentElement).toHaveTextContent("1");
});

test("books a stay for selected check-in and check-out dates", async () => {
  renderListing();
  const checkIn = dateOffset(1);
  const checkOut = dateOffset(3);

  await screen.findByRole("button", { name: "Reserve stay" });
  clickAvailableDate(checkIn);
  clickAvailableDate(checkOut);
  expect(screen.getByText((content, element) => element.classList.contains("booking-total")))
    .toHaveTextContent("2 nights × $175 = $350");
  fireEvent.click(screen.getByRole("button", { name: "Reserve stay" }));

  expect(await screen.findByRole("status")).toHaveTextContent(
    `Stay confirmed: ${checkIn} to ${checkOut} (2 nights, $350 total).`,
  );
  ensureMonthVisible(checkIn);
  expect(screen.getByRole("button", {
    name: `${dateLabel(checkIn)}, booked, selected check-in`,
  }))
    .toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith("/api/listings/1/bookings", expect.objectContaining({
    method: "POST",
    body: JSON.stringify({ checkIn, checkOut }),
  }));
});

test("shows an unavailable date conflict returned by the server", async () => {
  global.fetch.mockImplementation((url, options = {}) => {
    if (url === "/api/auth/me") {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ user: guest }) });
    }
    if (url === "/api/listings/1/bookings" && options.method === "POST") {
      return Promise.resolve({
        ok: false,
        json: () => Promise.resolve({ error: "Those dates are unavailable. Choose a different stay." }),
      });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve(listing) });
  });

  renderListing();
  await screen.findByRole("button", { name: "Reserve stay" });
  clickAvailableDate(dateOffset(1));
  clickAvailableDate(dateOffset(3));
  fireEvent.click(screen.getByRole("button", { name: "Reserve stay" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Those dates are unavailable.");
});
