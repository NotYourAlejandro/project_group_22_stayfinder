import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Avatar from "./Avatar.jsx";

const logo = "/logo.png";

function Header({ showSearchBar, user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const profileMenuRef = useRef(null);

  // Close the profile menu on any click/tap outside it, on Escape, or on navigation.
  useEffect(() => {
    if (!menuOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!profileMenuRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    setQuery(new URLSearchParams(location.search).get("search") || "");
  }, [location.search]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedQuery = query.trim();
    navigate(trimmedQuery ? `/?search=${encodeURIComponent(trimmedQuery)}` : "/");
  };

  const handleQueryChange = (event) => {
    const nextQuery = event.target.value;
    setQuery(nextQuery);

    if (location.pathname === "/") {
      const trimmedQuery = nextQuery.trim();
      navigate(
        trimmedQuery ? `/?search=${encodeURIComponent(trimmedQuery)}` : "/",
        { replace: true },
      );
    }
  };

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await onLogout();
      setMenuOpen(false);
      navigate("/");
    } catch (error) {
      setLogoutError(error.message);
    }
  };

  return (
    <nav className="site-header">
      <Link to="/" className="header-logo" aria-label="Go home">
        <img src={logo} alt="StayFinder logo" />
        <span className="header-brand-name">StayFinder</span>
      </Link>

      {showSearchBar && (
        <form className="header-search" onSubmit={handleSubmit}>
          <input
            type="text"
            value={query}
            onChange={handleQueryChange}
            placeholder="Search listings..."
            aria-label="Search listings"
          />

          <button type="submit" aria-label="Search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10.5 3a7.5 7.5 0 015.88 12.8l4.4 4.39a1 1 0 01-1.42 1.42l-4.39-4.4A7.5 7.5 0 1110.5 3zm0 2a5.5 5.5 0 100 11 5.5 5.5 0 000-11z" />
            </svg>
          </button>
        </form>
      )}

      {user ? (
        <div className="header-profile" ref={profileMenuRef}>
          <button
            className="profile-button"
            type="button"
            aria-expanded={menuOpen}
            aria-label="Open profile menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Avatar user={user} />
          </button>

          {menuOpen && (
            <ul className="profile-dropdown">
              <li>
                <Link to="/profile">Profile</Link>
              </li>
              <li>
                <button type="button" onClick={handleLogout}>Log Out</button>
              </li>
            </ul>
          )}
        </div>
      ) : (
        <div className="header-auth">
          <Link to="/signin" className="header-button">
            Log In
          </Link>

          <Link to="/signup" className="header-button header-button-primary">
            Sign Up
          </Link>
        </div>
      )}
      {logoutError && <span className="header-error" role="alert">{logoutError}</span>}
    </nav>
  );
}

export default Header;
