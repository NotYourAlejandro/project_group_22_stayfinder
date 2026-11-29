import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import ListingGrid from "../components/ListingGrid";
import { applyFilters, parseFilters } from "../utils/listingFilters";

function Home() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const location = useLocation();

  useEffect(() => {
    fetch("/api/listings")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to load listings.");
        }
        return response.json();
      })
      .then((data) => setListings(data))
      .catch(() => setError("Unable to load listings right now."))
      .finally(() => setLoading(false));
  }, []);

  const filters = useMemo(() => parseFilters(location.search), [location.search]);
  const filteredListings = useMemo(() => applyFilters(listings, filters), [listings, filters]);

  if (loading) {
    return <main className="home-page"><div className="home-state">Loading listings...</div></main>;
  }

  if (error) {
    return <main className="home-page"><div className="home-state error">{error}</div></main>;
  }

  return (
    <main className="home-page">
      {filteredListings.length === 0 ? (
        <div className="home-state">No listings match your search and filters.</div>
      ) : (
        <ListingGrid listings={filteredListings} highlightedAmenities={filters.amenities} />
      )}
    </main>
  );
}

export default Home;
