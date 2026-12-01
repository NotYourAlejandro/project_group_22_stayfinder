import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import CreateListing from "./CreateListing";

beforeEach(() => {
  global.fetch = jest.fn((url, options = {}) => {
    if (url === "/api/auth/me") {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ user: { id: 7, username: "host" } }),
      });
    }

    if (url === "/api/listing-filters") {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ amenities: ["Pool"] }),
      });
    }

    if (url === "/api/listings" && options.method === "POST") {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ listing: { id: 12 } }),
      });
    }

    return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("creates a listing with its form details and opens the new listing", async () => {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/listings/new"]}>
        <Routes>
          <Route path="/listings/new" element={<CreateListing />} />
          <Route path="/listings/:id" element={<p>New listing details</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  fireEvent.change(await screen.findByLabelText("Listing name"), {
    target: { value: "Lakeside cabin" },
  });
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: "A quiet place by the lake." },
  });
  fireEvent.change(screen.getByLabelText("Price per night ($)"), {
    target: { value: "175" },
  });
  fireEvent.change(screen.getByLabelText("Location"), {
    target: { value: "Bend, OR" },
  });
  fireEvent.change(screen.getByLabelText("Property size (sq ft)"), {
    target: { value: "900" },
  });
  fireEvent.change(screen.getByLabelText("Bedrooms"), {
    target: { value: "2" },
  });
  fireEvent.change(screen.getByLabelText("Bathrooms"), {
    target: { value: "1" },
  });
  fireEvent.click(await screen.findByLabelText("Pool"));
  fireEvent.click(screen.getByRole("button", { name: "Create listing" }));

  expect(await screen.findByText("New listing details")).toBeInTheDocument();
  const [, request] = global.fetch.mock.calls.find(([url]) => url === "/api/listings");
  expect(JSON.parse(request.body)).toMatchObject({
    name: "Lakeside cabin",
    price: 175,
    location: "Bend, OR",
    propertySize: 900,
    bedCount: 2,
    bathCount: 1,
    amenities: ["Pool"],
  });
});
