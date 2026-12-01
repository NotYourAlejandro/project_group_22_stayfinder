import { applyFilters, buildFilterQuery, parseFilters } from "./listingFilters";

const listings = [
  {
    id: 1,
    name: "Budget stay",
    location: "Portland",
    price: 80,
    propertySize: 900,
    bedCount: 2,
    bathCount: 1,
    reviews: [{ rating: 4 }, { rating: 2 }],
  },
  {
    id: 2,
    name: "Premium stay",
    location: "Austin",
    price: 220,
    propertySize: 1500,
    bedCount: 3,
    bathCount: 2,
    reviews: [{ rating: 5 }, { rating: 4 }],
  },
  {
    id: 3,
    name: "New stay",
    location: "Boston",
    price: 150,
    propertySize: 700,
    bedCount: 0,
    bathCount: 1,
    reviews: [],
  },
];

const filters = (sort) => ({
  ...parseFilters(""),
  sort,
});

test("sorts alphabetically by listing name when no sort is selected", () => {
  expect(applyFilters(listings, parseFilters("")).map((listing) => listing.id)).toEqual([1, 3, 2]);
  expect(applyFilters(listings, filters("name-asc")).map((listing) => listing.id)).toEqual([1, 3, 2]);
  expect(applyFilters(listings, filters("name-desc")).map((listing) => listing.id)).toEqual([2, 3, 1]);
  expect(buildFilterQuery(parseFilters(""))).toBe("");
});

test("sorts listings by price and location without mutating the input", () => {
  expect(applyFilters(listings, filters("price-asc")).map((listing) => listing.id)).toEqual([1, 3, 2]);
  expect(applyFilters(listings, filters("price-desc")).map((listing) => listing.id)).toEqual([2, 3, 1]);
  expect(applyFilters(listings, filters("location-asc")).map((listing) => listing.id)).toEqual([2, 3, 1]);
  expect(listings.map((listing) => listing.id)).toEqual([1, 2, 3]);
});

test("sorts by average property rating and puts unrated listings last", () => {
  expect(applyFilters(listings, filters("rating-desc")).map((listing) => listing.id)).toEqual([2, 1, 3]);
  expect(applyFilters(listings, filters("rating-asc")).map((listing) => listing.id)).toEqual([1, 2, 3]);
});

test("sorts by next available date and places listings without availability last", () => {
  const listingsWithAvailability = [
    { ...listings[0], nextAvailableDate: "2026-12-10" },
    { ...listings[1], nextAvailableDate: "2026-12-02" },
    { ...listings[2], nextAvailableDate: null },
  ];

  expect(applyFilters(listingsWithAvailability, filters("availability-asc")).map((listing) => listing.id))
    .toEqual([2, 1, 3]);
});

test("filters and sorts by property size, bedrooms, and bathrooms", () => {
  const rangeFilters = parseFilters(
    "?minSize=800&maxSize=1000&minBeds=1&maxBeds=2&minBaths=1&maxBaths=1",
  );
  expect(applyFilters(listings, rangeFilters).map((listing) => listing.id)).toEqual([1]);

  expect(applyFilters(listings, filters("size-asc")).map((listing) => listing.id)).toEqual([3, 1, 2]);
  expect(applyFilters(listings, filters("size-desc")).map((listing) => listing.id)).toEqual([2, 1, 3]);
  expect(applyFilters(listings, filters("beds-asc")).map((listing) => listing.id)).toEqual([3, 1, 2]);
  expect(applyFilters(listings, filters("beds-desc")).map((listing) => listing.id)).toEqual([2, 1, 3]);
  expect(applyFilters(listings, filters("baths-asc")).map((listing) => listing.id)).toEqual([1, 3, 2]);
  expect(applyFilters(listings, filters("baths-desc")).map((listing) => listing.id)).toEqual([2, 1, 3]);
});

test("preserves the selected sort in the query string and ignores unknown sorts", () => {
  const query = buildFilterQuery({
    ...filters("availability-asc"),
    location: "Portland",
    minSize: 800,
    maxBeds: 2,
    minBaths: 1,
  });

  expect(parseFilters(query)).toMatchObject({
    location: "Portland",
    minSize: 800,
    maxBeds: 2,
    minBaths: 1,
    sort: "availability-asc",
  });
  expect(parseFilters(buildFilterQuery(filters("name-desc"))).sort).toBe("name-desc");
  expect(parseFilters("?sort=unsupported").sort).toBe("name-asc");
  expect(parseFilters("?minSize=900.5&minBeds=-1")).toMatchObject({ minSize: null, minBeds: null });
});
