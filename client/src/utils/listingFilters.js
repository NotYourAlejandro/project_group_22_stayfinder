// Home-page search/filter state lives in the URL query string so filtered
// results survive refreshes and can be shared:
//   ?search=loft&location=austin&minPrice=100&maxPrice=300&amenity=Pool&amenity=Wi-Fi

function parsePrice(value) {
  if (value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function parseFilters(queryString) {
  const params = new URLSearchParams(queryString);
  return {
    search: params.get("search") || "",
    location: params.get("location") || "",
    minPrice: parsePrice(params.get("minPrice")),
    maxPrice: parsePrice(params.get("maxPrice")),
    amenities: params.getAll("amenity"),
  };
}

export function buildFilterQuery(filters) {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.location?.trim()) params.set("location", filters.location.trim());
  if (filters.minPrice != null) params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice != null) params.set("maxPrice", String(filters.maxPrice));
  for (const amenity of filters.amenities || []) params.append("amenity", amenity);
  const query = params.toString();
  return query ? `?${query}` : "";
}

// Number of filters (not counting the free-text search) currently applied.
export function countActiveFilters(filters) {
  return (
    (filters.location.trim() ? 1 : 0) +
    (filters.minPrice != null || filters.maxPrice != null ? 1 : 0) +
    filters.amenities.length
  );
}

export function applyFilters(listings, filters) {
  const search = filters.search.trim().toLowerCase();
  const location = filters.location.trim().toLowerCase();

  return listings.filter((listing) => {
    if (search) {
      const text = [listing.name, listing.description, listing.location, (listing.amenities || []).join(" ")]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!text.includes(search)) return false;
    }

    if (location && !(listing.location || "").toLowerCase().includes(location)) return false;

    const price = Number(listing.price);
    if (filters.minPrice != null && price < filters.minPrice) return false;
    if (filters.maxPrice != null && price > filters.maxPrice) return false;

    // AND logic: the listing must offer every selected amenity.
    const listingAmenities = listing.amenities || [];
    return filters.amenities.every((amenity) => listingAmenities.includes(amenity));
  });
}
