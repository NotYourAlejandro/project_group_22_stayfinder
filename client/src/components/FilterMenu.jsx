import { useEffect, useState } from "react";
import PriceRangeSlider from "./PriceRangeSlider.jsx";

// Price bounds and amenity list rarely change, so fetch them once per page load.
let filterOptionsRequest = null;
function loadFilterOptions() {
  if (!filterOptionsRequest) {
    filterOptionsRequest = fetch("/api/listing-filters").then((response) => {
      if (!response.ok) throw new Error("Unable to load filters.");
      return response.json();
    });
    filterOptionsRequest.catch(() => {
      filterOptionsRequest = null; // allow a retry next time the menu opens
    });
  }
  return filterOptionsRequest;
}

function FilterMenu({ filters, onChange }) {
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadFilterOptions()
      .then((data) => active && setOptions(data))
      .catch((loadError) => active && setError(loadError.message));
    return () => {
      active = false;
    };
  }, []);

  const update = (changes) => onChange({ ...filters, ...changes });

  const toggleAmenity = (amenity) => {
    const selected = filters.amenities.includes(amenity);
    update({
      amenities: selected
        ? filters.amenities.filter((item) => item !== amenity)
        : [...filters.amenities, amenity],
    });
  };

  const handlePriceChange = ([low, high]) => {
    // Leave a bound out of the URL when it sits at the edge of the range.
    update({
      minPrice: low <= options.minPrice ? null : low,
      maxPrice: high >= options.maxPrice ? null : high,
    });
  };

  const hasFilters = Boolean(
    filters.location.trim() || filters.minPrice != null || filters.maxPrice != null || filters.amenities.length,
  );

  return (
    <div className="header-dropdown filter-menu" role="dialog" aria-label="Filter listings">
      <div className="header-dropdown-heading">
        <h2>Filters</h2>
        {hasFilters && (
          <button
            type="button"
            className="filter-clear"
            onClick={() => update({ location: "", minPrice: null, maxPrice: null, amenities: [] })}
          >
            Clear all
          </button>
        )}
      </div>

      <section className="filter-section">
        <label className="filter-section-title" htmlFor="filter-location">Location</label>
        <input
          id="filter-location"
          className="filter-location-input"
          type="text"
          placeholder="City or state"
          value={filters.location}
          onChange={(event) => update({ location: event.target.value })}
        />
      </section>

      {error && <p className="filter-error" role="alert">{error}</p>}
      {!options && !error && <p className="filter-loading">Loading filters...</p>}

      {options && (
        <>
          <section className="filter-section">
            <h3 className="filter-section-title">Price per night</h3>
            <PriceRangeSlider
              min={options.minPrice}
              max={options.maxPrice}
              value={[
                Math.max(options.minPrice, Math.min(filters.minPrice ?? options.minPrice, options.maxPrice)),
                Math.min(options.maxPrice, Math.max(filters.maxPrice ?? options.maxPrice, options.minPrice)),
              ]}
              onChange={handlePriceChange}
            />
          </section>

          <section className="filter-section">
            <h3 className="filter-section-title">Amenities</h3>
            <div className="amenity-pills">
              {options.amenities.map((amenity) => {
                const selected = filters.amenities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    className={`amenity-pill${selected ? " is-selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => toggleAmenity(amenity)}
                  >
                    {amenity}
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default FilterMenu;
