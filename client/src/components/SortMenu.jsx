// Placeholder sort dropdown. Add sort options here (e.g. price, rating) and
// store the choice in the URL alongside the filters in utils/listingFilters.js.
function SortMenu() {
  return (
    <div className="header-dropdown sort-menu" role="dialog" aria-label="Sort listings">
      <div className="header-dropdown-heading">
        <h2>Sort by</h2>
      </div>
      <p className="sort-menu-placeholder">Sorting options are coming soon.</p>
    </div>
  );
}

export default SortMenu;
