import { fireEvent, render, screen } from "@testing-library/react";
import SortMenu from "./SortMenu";
import { parseFilters } from "../utils/listingFilters";

test("lets the user select a listing sort order", () => {
  const onChange = jest.fn();
  render(<SortMenu filters={parseFilters("")} onChange={onChange} />);

  expect(screen.getByRole("combobox", { name: "Sort listings" })).toHaveValue("name-asc");
  expect(screen.queryByRole("option", { name: "Default order" })).not.toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Name: Z to A" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Availability: soonest first" })).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox", { name: "Sort listings" }), {
    target: { value: "availability-asc" },
  });

  expect(onChange).toHaveBeenCalledWith("availability-asc");
});
