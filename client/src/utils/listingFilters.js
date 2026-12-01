// Home-page search/filter state lives in the URL query string so filtered
// results survive refreshes and can be shared:
//   ?search=loft&location=austin&minPrice=100&maxPrice=300&amenity=Pool&sort=availability-asc

export const SORT_OPTIONS = [
  { value: "name-asc", label: "Name: A to Z" },
  { value: "name-desc", label: "Name: Z to A" },
  { value: "availability-asc", label: "Availability: soonest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "location-asc", label: "Location: A to Z" },
  { value: "location-desc", label: "Location: Z to A" },
  { value: "rating-desc", label: "Rating: high to low" },
  { value: "rating-asc", label: "Rating: low to high" },
  { value: "size-asc", label: "Size: smallest first" },
  { value: "size-desc", label: "Size: largest first" },
  { value: "beds-asc", label: "Bedrooms: fewest first" },
  { value: "beds-desc", label: "Bedrooms: most first" },
  { value: "baths-asc", label: "Bathrooms: fewest first" },
  { value: "baths-desc", label: "Bathrooms: most first" },
];

const sortValues = new Set(SORT_OPTIONS.map(({ value }) => value));

function parsePrice(value) {
  if (value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function parseInteger(value, minimum) {
  if (value === null || value === "") return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum ? number : null;
}

function parseSort(value) {
  return sortValues.has(value) ? value : "name-asc";
}

export function parseFilters(queryString) {
  const params = new URLSearchParams(queryString);
  return {
    search: params.get("search") || "",
    location: params.get("location") || "",
    minPrice: parsePrice(params.get("minPrice")),
    maxPrice: parsePrice(params.get("maxPrice")),
    minSize: parseInteger(params.get("minSize"), 1),
    maxSize: parseInteger(params.get("maxSize"), 1),
    minBeds: parseInteger(params.get("minBeds"), 0),
    maxBeds: parseInteger(params.get("maxBeds"), 0),
    minBaths: parseInteger(params.get("minBaths"), 0),
    maxBaths: parseInteger(params.get("maxBaths"), 0),
    amenities: params.getAll("amenity"),
    sort: parseSort(params.get("sort")),
  };
}

export function buildFilterQuery(filters) {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.location?.trim()) params.set("location", filters.location.trim());
  if (filters.minPrice != null) params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice != null) params.set("maxPrice", String(filters.maxPrice));
  if (filters.minSize != null) params.set("minSize", String(filters.minSize));
  if (filters.maxSize != null) params.set("maxSize", String(filters.maxSize));
  if (filters.minBeds != null) params.set("minBeds", String(filters.minBeds));
  if (filters.maxBeds != null) params.set("maxBeds", String(filters.maxBeds));
  if (filters.minBaths != null) params.set("minBaths", String(filters.minBaths));
  if (filters.maxBaths != null) params.set("maxBaths", String(filters.maxBaths));
  for (const amenity of filters.amenities || []) params.append("amenity", amenity);
  if (filters.sort && filters.sort !== "name-asc") params.set("sort", filters.sort);
  const query = params.toString();
  return query ? `?${query}` : "";
}

// Number of filters (not counting the free-text search) currently applied.
export function countActiveFilters(filters) {
  return (
    (filters.location.trim() ? 1 : 0) +
    (filters.minPrice != null || filters.maxPrice != null ? 1 : 0) +
    (filters.minSize != null || filters.maxSize != null ? 1 : 0) +
    (filters.minBeds != null || filters.maxBeds != null ? 1 : 0) +
    (filters.minBaths != null || filters.maxBaths != null ? 1 : 0) +
    filters.amenities.length
  );
}

export function getPropertyRating(listing) {
  const summaryRating = listing.ratingSummary?.propertyRating;
  if (Number.isFinite(summaryRating)) return summaryRating;

  const ratings = (listing.reviews || [])
    .map((review) => review.rating)
    .filter((rating) => Number.isFinite(rating));
  if (!ratings.length) return null;

  return ratings.reduce((total, rating) => total + rating, 0) / ratings.length;
}

function sortListings(listings, sort) {
  const selectedSort = sort || "name-asc";
  if (selectedSort === "name-asc") {
    return [...listings].sort((first, second) =>
      (first.name || "").trim().localeCompare((second.name || "").trim(), undefined, {
        sensitivity: "base",
      }),
    );
  }

  const [field, direction] = selectedSort.split("-");
  const multiplier = direction === "desc" ? -1 : 1;
  const numericFields = {
    price: "price",
    size: "propertySize",
    beds: "bedCount",
    baths: "bathCount",
  };

  return [...listings].sort((first, second) => {
    if (field === "name") {
      return (first.name || "").trim().localeCompare((second.name || "").trim(), undefined, {
        sensitivity: "base",
      }) * multiplier;
    }

    if (numericFields[field]) {
      return (Number(first[numericFields[field]]) - Number(second[numericFields[field]])) * multiplier;
    }

    if (field === "location") {
      const firstLocation = (first.location || "").trim();
      const secondLocation = (second.location || "").trim();
      if (!firstLocation || !secondLocation) {
        return firstLocation ? -1 : secondLocation ? 1 : 0;
      }
      return firstLocation.localeCompare(secondLocation, undefined, { sensitivity: "base" }) * multiplier;
    }

    if (field === "rating") {
      const firstRating = getPropertyRating(first);
      const secondRating = getPropertyRating(second);
      if (firstRating == null || secondRating == null) {
        return firstRating == null ? (secondRating == null ? 0 : 1) : -1;
      }
      return (firstRating - secondRating) * multiplier;
    }

    if (field === "availability") {
      const firstDate = first.nextAvailableDate;
      const secondDate = second.nextAvailableDate;
      if (!firstDate || !secondDate) {
        return firstDate ? -1 : secondDate ? 1 : 0;
      }
      return firstDate.localeCompare(secondDate) * multiplier;
    }

    return 0;
  });
}

export function applyFilters(listings, filters) {
  const search = filters.search.trim().toLowerCase();
  const location = filters.location.trim().toLowerCase();

  const filteredListings = listings.filter((listing) => {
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

    const size = Number(listing.propertySize);
    if (filters.minSize != null && size < filters.minSize) return false;
    if (filters.maxSize != null && size > filters.maxSize) return false;

    const beds = Number(listing.bedCount);
    if (filters.minBeds != null && beds < filters.minBeds) return false;
    if (filters.maxBeds != null && beds > filters.maxBeds) return false;

    const baths = Number(listing.bathCount);
    if (filters.minBaths != null && baths < filters.minBaths) return false;
    if (filters.maxBaths != null && baths > filters.maxBaths) return false;

    // AND logic: the listing must offer every selected amenity.
    const listingAmenities = listing.amenities || [];
    return filters.amenities.every((amenity) => listingAmenities.includes(amenity));
  });

  return sortListings(filteredListings, filters.sort);
}
