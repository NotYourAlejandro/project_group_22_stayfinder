import { fireEvent, render, screen } from "@testing-library/react";
import FilterMenu from "./FilterMenu";
import { parseFilters } from "../utils/listingFilters";

beforeEach(() => {
  global.fetch = jest.fn(() => Promise.resolve({
    ok: true,
    json: () => Promise.resolve({
      minPrice: 0,
      maxPrice: 100,
      minSize: 500,
      maxSize: 1600,
      minBeds: 0,
      maxBeds: 4,
      minBaths: 1,
      maxBaths: 3,
      amenities: ["Pool"],
    }),
  }));
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("updates property ranges and clears them with the other filters", async () => {
  const filters = parseFilters("?minBeds=1");
  const onChange = jest.fn();
  render(<FilterMenu filters={filters} onChange={onChange} />);

  fireEvent.change(await screen.findByRole("slider", { name: "Minimum property size" }), {
    target: { value: "800" },
  });
  expect(onChange).toHaveBeenLastCalledWith({ ...filters, minSize: 800, maxSize: null });

  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  expect(onChange).toHaveBeenLastCalledWith({
    ...filters,
    location: "",
    minPrice: null,
    maxPrice: null,
    minSize: null,
    maxSize: null,
    minBeds: null,
    maxBeds: null,
    minBaths: null,
    maxBaths: null,
    amenities: [],
  });
});
