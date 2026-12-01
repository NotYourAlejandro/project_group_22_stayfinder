import { SORT_OPTIONS } from "../utils/listingFilters";

function SortMenu({ filters, onChange }) {
  return (
    <div className="header-dropdown sort-menu" role="dialog" aria-label="Sort listings">
      <div className="header-dropdown-heading">
        <h2>Sort by</h2>
      </div>
      <select
        id="listing-sort"
        className="sort-menu-select"
        aria-label="Sort listings"
        value={filters.sort}
        onChange={(event) => onChange(event.target.value)}
      >
        {SORT_OPTIONS.map(({ value, label }) => (
          <option value={value} key={value}>{label}</option>
        ))}
      </select>
    </div>
  );
}

export default SortMenu;
