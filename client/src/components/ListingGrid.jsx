import { Link } from "react-router-dom";
import { getPropertyRating } from "../utils/listingFilters";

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

function ListingGrid({
  listings = [],
  showAmenities = true,
  highlightedAmenities = [],
  className = "",
  onDeleteListing,
  deletingListingId = null,
}) {
  return (
    <div className={`listings-grid ${className}`.trim()}>
      {listings.map((listing) => {
        const rating = getPropertyRating(listing);
        const reviewCount = listing.ratingSummary?.reviewCount ?? listing.reviews?.length ?? 0;
        const hasPropertySpecs = [
          listing.propertySize,
          listing.bedCount,
          listing.bathCount,
        ].every((value) => value != null && Number.isFinite(Number(value)));
        const ratingLabel = rating == null
          ? "No reviews yet"
          : `Rated ${rating.toFixed(1)} out of 5 from ${reviewCount} ${reviewCount === 1 ? "review" : "reviews"}`;

        const card = (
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
              {hasPropertySpecs && (
                <p className="listing-card-specs">
                  {Number(listing.propertySize).toLocaleString()} sq ft
                  {" · "}{listing.bedCount} {Number(listing.bedCount) === 1 ? "bed" : "beds"}
                  {" · "}{listing.bathCount} {Number(listing.bathCount) === 1 ? "bath" : "baths"}
                </p>
              )}
              {listing.nextAvailableDate && (
                <p className="listing-card-availability">
                  Available from{" "}
                  {new Date(`${listing.nextAvailableDate}T00:00:00`).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              )}
              <p className="listing-card-rating" aria-label={ratingLabel}>
                <span aria-hidden="true">★</span> {rating != null ? rating.toFixed(1) : "New"}
                <span className="listing-card-rating-count">
                  {reviewCount ? ` · ${reviewCount} ${reviewCount === 1 ? "review" : "reviews"}` : " · No reviews"}
                </span>
              </p>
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
        );

        if (!onDeleteListing) {
          return card;
        }

        return (
          <div className="listing-card-with-actions" key={listing.id}>
            {card}
            <button
              type="button"
              className="listing-delete-button"
              aria-label={`Delete ${listing.name}`}
              disabled={deletingListingId === listing.id}
              onClick={() => onDeleteListing(listing)}
            >
              {deletingListingId === listing.id ? "Deleting..." : "Delete listing"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ListingGrid;
