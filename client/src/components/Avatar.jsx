import { useEffect, useState } from "react";

function getInitials(user) {
  const first = user?.firstName?.trim()?.[0] || "";
  const last = user?.lastName?.trim()?.[0] || "";
  const initials = `${first}${last}` || user?.username?.[0] || "?";
  return initials.toUpperCase();
}

// Shows the user's profile image, falling back to their initials when there
// is no image or it fails to load.
function Avatar({ user, className = "" }) {
  const src = user?.profileImage;
  const [failed, setFailed] = useState(false);
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.username || "User";

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return <img
        className={className}
        src={src}
        alt={fullName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />;
  }

  return (
    <span className={`${className} avatar-initials`.trim()} role="img" aria-label={fullName}>
      {getInitials(user)}
    </span>
  );
}

export default Avatar;
