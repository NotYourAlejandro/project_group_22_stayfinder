import { useEffect, useState } from "react";
import RangeSlider from "./RangeSlider.jsx";

// Filter bounds and amenity list rarely change, so fetch them once per page load.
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

function getRangeValues(min, max, selectedMin, selectedMax) {
  const low = Math.max(min, Math.min(selectedMin ?? min, max));
  const high = Math.max(low, Math.min(selectedMax ?? max, max));
  return [low, high];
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

  const handleIntegerRangeChange = (field, [low, high], min, max) => {
    update({
      [`min${field}`]: low <= min ? null : low,
      [`max${field}`]: high >= max ? null : high,
    });
  };

  const hasFilters = Boolean(
    filters.location.trim() ||
    filters.minPrice != null || filters.maxPrice != null ||
    filters.minSize != null || filters.maxSize != null ||
    filters.minBeds != null || filters.maxBeds != null ||
    filters.minBaths != null || filters.maxBaths != null ||
    filters.amenities.length,
  );

  return (
    <div className="header-dropdown filter-menu" role="dialog" aria-label="Filter listings">
      <div className="header-dropdown-heading">
        <h2>Filters</h2>
        {hasFilters && (
          <button
            type="button"
            className="filter-clear"
            onClick={() => update({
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
            })}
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
            <RangeSlider
              min={options.minPrice}
              max={options.maxPrice}
              value={getRangeValues(options.minPrice, options.maxPrice, filters.minPrice, filters.maxPrice)}
              onChange={handlePriceChange}
              minimumLabel="Minimum price"
              maximumLabel="Maximum price"
              formatValue={(value) => `$${Number(value).toLocaleString()}`}
            />
          </section>

          <section className="filter-section">
            <h3 className="filter-section-title">Property size (sq ft)</h3>
            <RangeSlider
              min={options.minSize}
              max={options.maxSize}
              value={getRangeValues(options.minSize, options.maxSize, filters.minSize, filters.maxSize)}
              onChange={(value) => handleIntegerRangeChange("Size", value, options.minSize, options.maxSize)}
              minimumLabel="Minimum property size"
              maximumLabel="Maximum property size"
              formatValue={(value) => `${Number(value).toLocaleString()} sq ft`}
            />
          </section>

          <section className="filter-section">
            <h3 className="filter-section-title">Bedrooms</h3>
            <RangeSlider
              min={options.minBeds}
              max={options.maxBeds}
              value={getRangeValues(options.minBeds, options.maxBeds, filters.minBeds, filters.maxBeds)}
              onChange={(value) => handleIntegerRangeChange("Beds", value, options.minBeds, options.maxBeds)}
              minimumLabel="Minimum bedrooms"
              maximumLabel="Maximum bedrooms"
              formatValue={(value) => `${value} ${value === 1 ? "bedroom" : "bedrooms"}`}
            />
          </section>

          <section className="filter-section">
            <h3 className="filter-section-title">Bathrooms</h3>
            <RangeSlider
              min={options.minBaths}
              max={options.maxBaths}
              value={getRangeValues(options.minBaths, options.maxBaths, filters.minBaths, filters.maxBaths)}
              onChange={(value) => handleIntegerRangeChange("Baths", value, options.minBaths, options.maxBaths)}
              minimumLabel="Minimum bathrooms"
              maximumLabel="Maximum bathrooms"
              formatValue={(value) => `${value} ${value === 1 ? "bathroom" : "bathrooms"}`}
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
