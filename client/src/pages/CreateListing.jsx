import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function CreateListing() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    location: "",
    phoneNumber: "",
    propertyType: "apartment",
    propertySize: "",
    bedCount: "",
    bathCount: "",
    amenities: [],
  });
  const [imageFiles, setImageFiles] = useState([]);
  const [amenityOptions, setAmenityOptions] = useState([]);
  const [amenitiesLoading, setAmenitiesLoading] = useState(true);
  const [amenitiesError, setAmenitiesError] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/listing-filters")
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load amenity options.");
        return response.json();
      })
      .then((data) => {
        if (active) setAmenityOptions(data.amenities || []);
      })
      .catch((loadError) => {
        if (active) setAmenitiesError(loadError.message);
      })
      .finally(() => {
        if (active) setAmenitiesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  };

  const handleImageChange = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length > 5) {
      setImageFiles([]);
      setError("Choose no more than 5 images.");
      event.target.value = "";
      return;
    }

    const oversizedFile = files.find((file) => file.size > 5 * 1024 * 1024);
    if (oversizedFile) {
      setImageFiles([]);
      setError(`${oversizedFile.name} is too large. Each image must be 5 MB or smaller.`);
      event.target.value = "";
      return;
    }

    setError("");
    setImageFiles(files);
  };

  const toggleAmenity = (amenity) => {
    setFormData((previous) => ({
      ...previous,
      amenities: previous.amenities.includes(amenity)
        ? previous.amenities.filter((item) => item !== amenity)
        : [...previous.amenities, amenity],
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const body = new FormData();
      body.append("name", formData.name);
      body.append("description", formData.description);
      body.append("price", String(Number(formData.price)));
      body.append("location", formData.location);
      body.append("phone_number", formData.phoneNumber);
      body.append("propertyType", formData.propertyType);
      body.append("propertySize", String(Number(formData.propertySize)));
      body.append("bedCount", String(Number(formData.bedCount)));
      body.append("bathCount", String(Number(formData.bathCount)));
      body.append("amenities", JSON.stringify(formData.amenities));
      imageFiles.forEach((file) => body.append("imageFiles", file));

      const response = await fetch("/api/listings", {
        method: "POST",
        credentials: "same-origin",
        body,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Unable to create listing.");
      }
      if (!data.listing?.id) {
        throw new Error("Your listing was created, but its page could not be opened. Check your profile listings.");
      }

      navigate(`/listings/${data.listing.id}`);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return <main className="create-listing-page"><p role="status">Loading your account...</p></main>;
  }

  if (!user) {
    return (
      <main className="create-listing-page">
        <section className="create-listing-card">
          <h1>Create a listing</h1>
          <p>You need to sign in before you can create a listing.</p>
          <Link className="my-link" to="/signin" state={{ from: "/listings/new" }}>
            Sign in
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="create-listing-page">
      <section className="create-listing-card">
        <p className="eyebrow">For hosts</p>
        <h1>Create a listing</h1>
        <p className="create-listing-intro">Add the details guests need to find your property.</p>

        {error && <p className="create-listing-error" role="alert">{error}</p>}

        <form className="create-listing-form" onSubmit={handleSubmit}>
          <div className="listing-form-group">
            <label htmlFor="listing-name">Listing name</label>
            <input
              id="listing-name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="listing-form-group">
            <label htmlFor="listing-description">Description</label>
            <textarea
              id="listing-description"
              name="description"
              rows="5"
              value={formData.description}
              onChange={handleChange}
              required
            />
          </div>

          <div className="listing-form-row">
            <div className="listing-form-group">
              <label htmlFor="listing-price">Price per night ($)</label>
              <input
                id="listing-price"
                name="price"
                type="number"
                min="0.01"
                step="0.01"
                value={formData.price}
                onChange={handleChange}
                required
              />
            </div>

            <div className="listing-form-group">
              <label htmlFor="listing-location">Location</label>
              <input
                id="listing-location"
                name="location"
                type="text"
                value={formData.location}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="listing-form-row">
            <div className="listing-form-group">
              <label htmlFor="listing-type">Property type</label>
              <select
                id="listing-type"
                name="propertyType"
                value={formData.propertyType}
                onChange={handleChange}
                required
              >
                <option value="apartment">Apartment</option>
                <option value="house">House</option>
                <option value="villa">Villa</option>
              </select>
            </div>

            <div className="listing-form-group">
              <label htmlFor="listing-size">Property size (sq ft)</label>
              <input
                id="listing-size"
                name="propertySize"
                type="number"
                min="1"
                step="1"
                value={formData.propertySize}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="listing-form-row">
            <div className="listing-form-group">
              <label htmlFor="listing-beds">Bedrooms</label>
              <input
                id="listing-beds"
                name="bedCount"
                type="number"
                min="0"
                step="1"
                value={formData.bedCount}
                onChange={handleChange}
                required
              />
            </div>

            <div className="listing-form-group">
              <label htmlFor="listing-baths">Bathrooms</label>
              <input
                id="listing-baths"
                name="bathCount"
                type="number"
                min="0"
                step="1"
                value={formData.bathCount}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="listing-form-group">
            <label htmlFor="listing-phone">Contact phone (optional)</label>
            <input
              id="listing-phone"
              name="phoneNumber"
              type="tel"
              value={formData.phoneNumber}
              onChange={handleChange}
            />
          </div>

          <div className="listing-form-group">
            <label htmlFor="listing-images">Property images (optional)</label>
            <input
              id="listing-images"
              name="imageFiles"
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              multiple
              onChange={handleImageChange}
            />
            <p className="create-listing-hint">
              Choose up to 5 PNG, JPEG, GIF, or WebP images. Each image must be 5 MB or smaller.
            </p>
            {imageFiles.length > 0 && (
              <ul className="listing-selected-images" aria-label="Selected property images">
                {imageFiles.map((file, index) => (
                  <li key={`${file.name}-${file.lastModified}-${index}`}>{file.name}</li>
                ))}
              </ul>
            )}
          </div>

          <fieldset className="listing-form-amenities">
            <legend>Amenities</legend>
            {amenitiesLoading && <p role="status">Loading amenities...</p>}
            {amenitiesError && (
              <p className="create-listing-hint" role="status">
                {amenitiesError} You can still create the listing without selecting amenities.
              </p>
            )}
            {!amenitiesLoading && amenityOptions.length > 0 && (
              <div className="amenity-pills">
                {amenityOptions.map((amenity) => (
                  <button
                    className={`amenity-pill${formData.amenities.includes(amenity) ? " is-selected" : ""}`}
                    type="button"
                    aria-pressed={formData.amenities.includes(amenity)}
                    key={amenity}
                    onClick={() => toggleAmenity(amenity)}
                  >
                    {amenity}
                  </button>
                ))}
              </div>
            )}
          </fieldset>

          <div className="create-listing-actions">
            <Link className="create-listing-cancel" to="/profile">Cancel</Link>
            <button type="submit" className="create-listing-submit" disabled={submitting}>
              {submitting ? "Creating listing..." : "Create listing"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}

export default CreateListing;
