import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar.jsx";
import AvailabilityCalendar from "../components/AvailabilityCalendar.jsx";
import { useAuth } from "../context/AuthContext";

const millisecondsPerNight = 24 * 60 * 60 * 1000;

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getNightCount(checkIn, checkOut) {
  return (Date.parse(`${checkOut}T00:00:00.000Z`) - Date.parse(`${checkIn}T00:00:00.000Z`))
    / millisecondsPerNight;
}

function rangesOverlap(checkIn, checkOut, unavailableDates) {
  return unavailableDates.some((range) => checkIn < range.checkOut && checkOut > range.checkIn);
}

function Listing() {
  const { id } = useParams();
  const { user } = useAuth();
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [booking, setBooking] = useState(null);
  const [bookingError, setBookingError] = useState("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  useEffect(() => {
    const fetchListing = async () => {
      try {
        const response = await fetch(`/api/listings/${id}`);

        if (!response.ok) {
          throw new Error(`Error fetching listing: ${response.statusText}`);
        }

        const data = await response.json();
        setListing(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchListing();
  }, [id]);

  if (loading) {
    return <main className="listing-message">Loading listing...</main>;
  }

  if (error) {
    return <main className="listing-message">Error: {error}</main>;
  }

  if (!listing) {
    return <main className="listing-message">Listing not found.</main>;
  }

  const reviews = listing.reviews || [];
  const images = listing.images || [];

  // Get the rating averages calculated by the backend
  const ratingSummary = listing.ratingSummary || {};
  const propertyRating = ratingSummary.propertyRating;
  const hostRating = ratingSummary.hostRating;
  const amenityRatings = ratingSummary.amenityRatings || {};
  const hasPropertySpecs = [
    listing.propertySize,
    listing.bedCount,
    listing.bathCount,
  ].every((value) => value != null && Number.isFinite(Number(value)));
  const today = getLocalDateString();
  const nights = checkIn && checkOut && checkOut > checkIn ? getNightCount(checkIn, checkOut) : 0;
  const totalPrice = nights * Number(listing.price);
  const unavailableDates = listing.unavailableDates || [];
  const datesUnavailable = Boolean(
    checkIn && checkOut && rangesOverlap(checkIn, checkOut, unavailableDates),
  );
  const isOwnListing = Boolean(user && listing.owner && Number(user.id) === Number(listing.owner.id));

  const handleSelectDate = (date) => {
    setBooking(null);
    setBookingError("");
    if (!checkIn || checkOut || date <= checkIn || rangesOverlap(checkIn, date, unavailableDates)) {
      setCheckIn(date);
      setCheckOut("");
    } else {
      setCheckOut(date);
    }
  };

  const handleBookingSubmit = async (event) => {
    event.preventDefault();
    setBookingError("");
    setBooking(null);

    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setBookingError("Choose a check-in and a later check-out date.");
      return;
    }
    if (datesUnavailable) {
      setBookingError("Those dates are unavailable. Choose a different stay.");
      return;
    }

    setBookingSubmitting(true);
    try {
      const response = await fetch(`/api/listings/${id}/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ checkIn, checkOut }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Unable to book this stay.");
      }
      setBooking(data.booking);
      setListing((current) => ({
        ...current,
        unavailableDates: [
          ...(current.unavailableDates || []),
          { checkIn: data.booking.checkIn, checkOut: data.booking.checkOut },
        ],
      }));
    } catch (bookingRequestError) {
      setBookingError(bookingRequestError.message);
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <main className="listing-content">
      {/* Listing heading */}
      <section className="listing-header">
        <div>
          <h1>{listing.name}</h1>

          <div className="listing-meta">
            <span className="listing-rating">
              ★ {propertyRating != null ? propertyRating.toFixed(1) : "New"}
            </span>
            <span>{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</span>
            <div className="description-actions">
              {listing.phone_number && (
                <a
                  href={`tel:${listing.phone_number}`}
                  className="listing-phone"
                  aria-label={`Call ${listing.phone_number}`}
                >
                  <svg
                    className="phone-icon"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M6.6 10.8c1.8 3.5 4.7 6.4 8.2 8.2l2.7-2.7c.3-.3.8-.4 1.2-.3 1.3.4 2.7.6 4.2.6.7 0 1.2.5 1.2 1.2V21c0 .7-.5 1.2-1.2 1.2C11.1 22.2 1.8 12.9 1.8 3.2c0-.7.5-1.2 1.2-1.2h3.1c.7 0 1.2.5 1.2 1.2 0 1.5.2 2.9.6 4.2.1.4 0 .9-.3 1.2l-2.7 2.7z"
                      fill="currentColor"
                    />
                  </svg>
                  {listing.phone_number}
                </a>
              )}
            </div>
          </div>
        </div>

        {listing.owner && (
          <Link to={`/profile/${listing.owner.id}`} className="listing-host">
            {listing.owner.profileImage && (
              <img
                src={listing.owner.profileImage}
                alt=""
                className="host-image"
                referrerPolicy="no-referrer"
              />
            )}

            <div>
              <span className="host-label">Hosted by</span>
              <strong>
                {listing.owner.firstName} {listing.owner.lastName}
              </strong>

              <span className="host-rating">
                ★ {hostRating != null ? hostRating.toFixed(1) : "Not rated yet"}
              </span>
            </div>
          </Link>
        )}
      </section>

      {/* Photo gallery */}
      {images.length > 0 && (
        <section className="listing-gallery">
          {images.slice(0, 5).map((image, index) => (
            <div className="gallery-image" key={index}>
              <img src={image} alt={`${listing.name} view ${index + 1}`} />
            </div>
          ))}
        </section>
      )}

      {/* Listing information */}
      <div className="listing-details">
        <section className="listing-description">
          <div className="section-heading">
            <h2>About this listing</h2>
          </div>

          {hasPropertySpecs && (
            <dl className="listing-property-specs">
              <div>
                <dt>Property size</dt>
                <dd>{Number(listing.propertySize).toLocaleString()} sq ft</dd>
              </div>
              <div>
                <dt>Bedrooms</dt>
                <dd>{listing.bedCount}</dd>
              </div>
              <div>
                <dt>Bathrooms</dt>
                <dd>{listing.bathCount}</dd>
              </div>
            </dl>
          )}

          <p>{listing.description}</p>

          <section className="card availability-card mt-3" aria-labelledby="book-stay-title">
            <div className="card-body">
              <div className="booking-heading">
                <h3 id="book-stay-title" className="availability-title">Book this stay</h3>
                <span className="badge text-bg-light">Instant booking</span>
              </div>

              <AvailabilityCalendar
                unavailableDates={unavailableDates}
                today={today}
                checkIn={checkIn}
                checkOut={checkOut}
                onSelectDate={handleSelectDate}
              />

              <div className="booking-date-summary" aria-live="polite">
                <span>Check-in: <strong>{checkIn || "Choose a day"}</strong></span>
                <span>Check-out: <strong>{checkOut || "Choose a day"}</strong></span>
              </div>

              <form onSubmit={handleBookingSubmit}>
                {nights > 0 && (
                  <p className="booking-total">
                    {nights} {nights === 1 ? "night" : "nights"} ×
                    {" "}${Number(listing.price).toLocaleString()} ={" "}
                    <strong>${totalPrice.toLocaleString()}</strong>
                  </p>
                )}

                {bookingError && <p className="booking-error" role="alert">{bookingError}</p>}

                {!user && (
                  <p className="booking-signin">
                    <Link to="/signin">Sign in</Link> to reserve this stay.
                  </p>
                )}
                {isOwnListing && (
                  <p className="booking-signin">You cannot book your own listing.</p>
                )}

                <div className="booking-actions">
                  <button
                    type="submit"
                    className="btn btn-success"
                    disabled={
                      !user || isOwnListing || !checkIn || !checkOut || checkOut <= checkIn ||
                      datesUnavailable || bookingSubmitting
                    }
                  >
                    {bookingSubmitting ? "Booking..." : "Reserve stay"}
                  </button>
                </div>
              </form>

              {booking && (
                <p className="booking-confirmation" role="status" aria-live="polite">
                  Stay confirmed: {booking.checkIn} to {booking.checkOut} ({booking.nights}{" "}
                  {booking.nights === 1 ? "night" : "nights"}, ${Number(booking.totalPrice).toLocaleString()} total).
                </p>
              )}
            </div>
          </section>
        </section>

        <aside className="listing-price-card">
          <span className="price-label">Price per night</span>
          <p className="listing-price">
            <span className="listing-price-value">
              ${Number(listing.price).toLocaleString()}
            </span>
            <span> / night</span>
          </p>
        </aside>
      </div>

      {/* Amenity ratings */}
      <section className="listing-amenity-ratings">
        <div className="section-heading">
          <h2>Amenity ratings</h2>
        </div>

        {Object.entries(amenityRatings).length === 0 ? (
          <p>No amenity ratings available yet.</p>
        ) : (
          <div className="amenity-rating-grid">
            {Object.entries(amenityRatings).map(([amenity, rating]) => (
              <div className="amenity-rating" key={amenity}>
                <strong>{amenity}</strong>
                <span>
                  {rating != null ? `★ ${rating.toFixed(1)}` : "Not rated yet"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reviews */}
      <section className="listing-reviews">
        <div className="section-heading">
          <h2>Guest reviews</h2>
          {reviews.length > 0 && (
            <span className="review-summary">
              ★ {propertyRating != null ? propertyRating.toFixed(1) : "New"} ·{" "}
              {reviews.length} reviews
            </span>
          )}
        </div>
        <Link
          to={`/listings/${listing.id}/review`}
          className="write-review-button"
        >
          Write a Review
        </Link>

        {reviews.length === 0 ? (
          <p className="no-reviews">
            This listing doesn't have any reviews yet.
          </p>
        ) : (
          <div className="review-grid">
            {reviews.map((review, index) => (
              <article key={review.id ?? index} className="review">
                {review.author && (
                  <Link to={`/profile/${review.author.id}`} className="review-author">
                    <Avatar className="review-author-avatar" user={review.author} />
                    <span className="review-author-name">
                      {review.author.firstName} {review.author.lastName}
                    </span>
                  </Link>
                )}

                <div className="review-top">
                  <h3><b>{review.title}</b></h3>
                  <span className="review-stars">
                    {"★".repeat(review.rating)}
                    {"☆".repeat(Math.max(0, 5 - review.rating))}
                  </span>
                </div>

                <p>{review.content}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default Listing;
