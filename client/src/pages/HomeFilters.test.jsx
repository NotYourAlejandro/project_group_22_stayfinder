import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Header from "../components/Header";
import Home from "./Home";

const originalFetch = global.fetch;

const listings = [
  {
    id: 1,
    name: "Small cabin",
    description: "A compact cabin.",
    location: "Bend",
    price: 100,
    propertySize: 500,
    bedCount: 1,
    bathCount: 1,
    amenities: [],
    reviews: [],
  },
  {
    id: 2,
    name: "Large house",
    description: "A spacious house.",
    location: "Salem",
    price: 200,
    propertySize: 1500,
    bedCount: 4,
    bathCount: 3,
    amenities: [],
    reviews: [],
  },
];

beforeEach(() => {
  global.fetch = jest.fn((url) => Promise.resolve({
    ok: true,
    json: () => Promise.resolve(url === "/api/listings" ? listings : {
      minPrice: 100,
      maxPrice: 200,
      minSize: 500,
      maxSize: 1500,
      minBeds: 1,
      maxBeds: 4,
      minBaths: 1,
      maxBaths: 3,
      amenities: [],
    }),
  }));
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

test("moving the minimum size slider filters listings on the home page", async () => {
  render(
    <MemoryRouter>
      <Header showSearchBar user={null} onLogout={jest.fn()} />
      <Home />
    </MemoryRouter>,
  );

  expect(await screen.findByText("Small cabin")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Filter listings" }));
  fireEvent.change(await screen.findByRole("slider", { name: "Minimum property size" }), {
    target: { value: "1000" },
  });

  expect(screen.getByText("Large house")).toBeInTheDocument();
  expect(screen.queryByText("Small cabin")).not.toBeInTheDocument();
});

test("moving the maximum bedroom slider filters listings on the home page", async () => {
  render(
    <MemoryRouter>
      <Header showSearchBar user={null} onLogout={jest.fn()} />
      <Home />
    </MemoryRouter>,
  );

  expect(await screen.findByText("Large house")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Filter listings" }));
  fireEvent.change(await screen.findByRole("slider", { name: "Maximum bedrooms" }), {
    target: { value: "3" },
  });

  expect(screen.getByText("Small cabin")).toBeInTheDocument();
  expect(screen.queryByText("Large house")).not.toBeInTheDocument();
});
