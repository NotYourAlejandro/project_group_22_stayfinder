import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import ListingGrid from "../components/ListingGrid";
import Avatar from "../components/Avatar.jsx";
import EditableText from "../components/EditableText.jsx";
import { useAuth } from "../context/AuthContext";

const MAX_BIO_LENGTH = 1000;
const MAX_CITY_LENGTH = 100;

function Profile({ user: fallbackUser }) {
  const { id } = useParams();
  const [user, setUser] = useState(fallbackUser || null);
  const [loading, setLoading] = useState(true);
  const { user: authUser, updateProfile, updateProfileImage } = useAuth();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [deletingListingId, setDeletingListingId] = useState(null);
  const [listingDeleteError, setListingDeleteError] = useState("");

  useEffect(() => {
    const targetId = id ? Number(id) : fallbackUser?.id || 1;

    fetch(`/api/users/${targetId}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to load profile.");
        }
        return response.json();
      })
      .then((data) => setUser(data))
      .catch(() => setUser(fallbackUser || null))
      .finally(() => setLoading(false));
  }, [fallbackUser, id]);

  const handleImageChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError("");
    setUploading(true);
    try {
      const updated = await updateProfileImage(file);
      setUser((current) => ({ ...current, profileImage: updated.profileImage }));
    } catch (error) {
      setUploadError(error.message);
    } finally {
      setUploading(false);
    }
  };

  const saveProfileField = async (field, value) => {
    const updated = await updateProfile({ [field]: value });
    setUser((current) => ({ ...current, [field]: updated[field] }));
  };

  const deleteListing = async (listing) => {
    if (!window.confirm(`Delete "${listing.name}"? This cannot be undone.`)) return;

    setListingDeleteError("");
    setDeletingListingId(listing.id);
    try {
      const response = await fetch(`/api/listings/${listing.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Unable to delete listing.");
      }

      setUser((current) => ({
        ...current,
        listings: current.listings.filter((item) => item.id !== listing.id),
      }));
    } catch (error) {
      setListingDeleteError(error.message);
    } finally {
      setDeletingListingId(null);
    }
  };

  if (loading) {
    return <main className="profile-page"><div className="profile-state">Loading profile...</div></main>;
  }

  if (!user) {
    return <main className="profile-page"><div className="profile-state">Profile not found.</div></main>;
  }

  const isOwnProfile = Boolean(authUser && authUser.id === user.id);
  const hasListings = Boolean(user.listings?.length);

  return (
    <main className="profile-page">
      <section className="profile-card">
        <div className="profile-image-column">
          {isOwnProfile ? (
            <>
              <button
                type="button"
                className="profile-avatar-edit"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                aria-label="Change profile picture"
              >
                <Avatar className="profile-avatar" user={user} />
                <span className="profile-avatar-edit-bar" aria-hidden="true">
                  {uploading ? (
                    <span className="profile-avatar-edit-text">Uploading...</span>
                  ) : (
                    <svg viewBox="0 0 24 24">
                      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                    </svg>
                  )}
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                onChange={handleImageChange}
                hidden
              />
              {uploadError && <p className="profile-avatar-error" role="alert">{uploadError}</p>}
            </>
          ) : (
            <Avatar className="profile-avatar" user={user} />
          )}
        </div>

        <div className="profile-content">
          <div className="profile-header-row">
            <h1>{user.firstName} {user.lastName}</h1>
            {hasListings && (
              <div className="profile-score">
                <span>★</span>
                <strong>{user.rating ? user.rating.toFixed(1) : "New"}</strong>
              </div>
            )}
          </div>

          <EditableText
            className="profile-city"
            label="Location"
            value={user.city}
            fallback="Unknown"
            canEdit={isOwnProfile}
            maxLength={MAX_CITY_LENGTH}
            onSave={(city) => saveProfileField("city", city)}
          />
          <EditableText
            className="profile-bio"
            label="Bio"
            value={user.bio}
            fallback="This host is new to StayFinder."
            canEdit={isOwnProfile}
            multiline
            maxLength={MAX_BIO_LENGTH}
            onSave={(bio) => saveProfileField("bio", bio)}
          />
        </div>
      </section>

      <section className="profile-listings">
        <div className="section-heading">
          <h2>{user.firstName}'s listings</h2>
        </div>

        {listingDeleteError && <p className="profile-listing-error" role="alert">{listingDeleteError}</p>}

        {hasListings ? (
          <ListingGrid
            listings={user.listings}
            showAmenities={false}
            className="profile-listings-grid"
            onDeleteListing={isOwnProfile ? deleteListing : undefined}
            deletingListingId={deletingListingId}
          />
        ) : (
          <p className="profile-listings-empty">This user has not created any listings.</p>
        )}
      </section>
    </main>
  );
}

export default Profile;