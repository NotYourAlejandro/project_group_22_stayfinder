import { Link } from "react-router-dom";

const MAX_CARD_AMENITIES = 3;

// Amenities to show on a card: ones matching the active filter come first so a
// filtered result always shows why it matched.
function cardAmenities(amenities = [], highlighted = []) {
  const sorted = [
    ...amenities.filter((amenity) => highlighted.includes(amenity)),
    ...amenities.filter((amenity) => !highlighted.includes(amenity)),
  ];
  const shown = sorted.slice(0, Math.max(MAX_CARD_AMENITIES, highlighted.length));
  return { shown, hiddenCount: sorted.length - shown.length };
}

function ListingGrid({ listings = [], showAmenities = true, highlightedAmenities = [], className = "" }) {
  return (
    <div className={`listings-grid ${className}`.trim()}>
      {listings.map((listing) => (
        <Link to={`/listings/${listing.id}`} className="listing-card" key={listing.id}>
          <div className="listing-card-image">
            <img
              src={
                (listing.images && listing.images[0]) ||
                "https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1200&q=80"
              }
              alt={listing.name}
            />
          </div>

          <div className="listing-card-body">
            <div className="listing-card-top">
              <h2>{listing.name}</h2>
              <span className="listing-price">${listing.price}/night</span>
            </div>

            <p className="listing-location">{listing.location}</p>
            <p className="listing-description">{listing.description}</p>

            {showAmenities && (
              <div className="listing-amenities">
                {(() => {
                  const { shown, hiddenCount } = cardAmenities(listing.amenities, highlightedAmenities);
                  return (
                    <>
                      {shown.map((amenity) => (
                        <span
                          key={`${listing.id}-${amenity}`}
                          className={highlightedAmenities.includes(amenity) ? "is-highlighted" : undefined}
                        >
                          {amenity}
                        </span>
                      ))}
                      {hiddenCount > 0 && (
                        <span className="listing-amenities-more" title={`${hiddenCount} more`}>
                          +{hiddenCount}
                        </span>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}

export default ListingGrid;
