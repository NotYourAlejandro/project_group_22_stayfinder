import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Avatar from "./Avatar.jsx";
import FilterMenu from "./FilterMenu.jsx";
import SortMenu from "./SortMenu.jsx";
import useDismiss from "../hooks/useDismiss";
import { buildFilterQuery, countActiveFilters, parseFilters } from "../utils/listingFilters";

const logo = "/logo.png";

function Header({ showSearchBar, user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openSearchMenu, setOpenSearchMenu] = useState(null); // "sort" | "filter" | null
  const [query, setQuery] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const profileMenuRef = useRef(null);
  const searchAreaRef = useRef(null);
  const lastHomeSearchRef = useRef("");

  const isHome = location.pathname === "/";
  if (isHome) lastHomeSearchRef.current = location.search;
  // Off the home page, keep showing the filters the user last applied there.
  const homeSearch = isHome ? location.search : lastHomeSearchRef.current;
  const filters = useMemo(() => parseFilters(homeSearch), [homeSearch]);
  const activeFilterCount = countActiveFilters(filters);

  const closeProfileMenu = useCallback(() => setMenuOpen(false), []);
  const closeSearchMenu = useCallback(() => setOpenSearchMenu(null), []);
  useDismiss(profileMenuRef, menuOpen, closeProfileMenu);
  useDismiss(searchAreaRef, Boolean(openSearchMenu), closeSearchMenu);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    setQuery(filters.search);
  }, [filters.search]);

  // Show the home page with the given search/filter state. While already on
  // the home page, replace the history entry so typing doesn't spam history.
  const showResults = (nextFilters) => {
    navigate(`/${buildFilterQuery(nextFilters)}`, { replace: isHome });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    showResults({ ...filters, search: query });
  };

  const handleQueryChange = (event) => {
    const nextQuery = event.target.value;
    setQuery(nextQuery);
    if (isHome) showResults({ ...filters, search: nextQuery });
  };

  const toggleSearchMenu = (menu) => {
    setOpenSearchMenu((current) => (current === menu ? null : menu));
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
        <div className="header-search-area" ref={searchAreaRef}>
          <form className="header-search" onSubmit={handleSubmit}>
            <input
              type="text"
              value={query}
              onChange={handleQueryChange}
              placeholder="Search listings..."
              aria-label="Search listings"
            />

            <button
              type="button"
              className={`header-search-tool${openSearchMenu === "sort" ? " is-open" : ""}`}
              aria-label="Sort listings"
              aria-expanded={openSearchMenu === "sort"}
              onClick={() => toggleSearchMenu("sort")}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 3l-4 4h3v13h2V7h3L7 3zm10 18l4-4h-3V4h-2v13h-3l4 4z" />
              </svg>
            </button>

            <button
              type="button"
              className={`header-search-tool${openSearchMenu === "filter" ? " is-open" : ""}`}
              aria-label={activeFilterCount ? `Filter listings (${activeFilterCount} active)` : "Filter listings"}
              aria-expanded={openSearchMenu === "filter"}
              onClick={() => toggleSearchMenu("filter")}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 4a1 1 0 011-1h16a1 1 0 01.8 1.6L14 12.67V19a1 1 0 01-.55.9l-3 1.5A1 1 0 019 20.5v-7.83L3.2 4.6A1 1 0 013 4z" />
              </svg>
              {activeFilterCount > 0 && (
                <span className="header-filter-badge" aria-hidden="true">{activeFilterCount}</span>
              )}
            </button>

            <button type="submit" aria-label="Search">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M10.5 3a7.5 7.5 0 015.88 12.8l4.4 4.39a1 1 0 01-1.42 1.42l-4.39-4.4A7.5 7.5 0 1110.5 3zm0 2a5.5 5.5 0 100 11 5.5 5.5 0 000-11z" />
              </svg>
            </button>
          </form>

          {openSearchMenu === "sort" && (
            <SortMenu filters={filters} onChange={(sort) => showResults({ ...filters, sort })} />
          )}
          {openSearchMenu === "filter" && (
            <FilterMenu filters={filters} onChange={(nextFilters) => showResults({ ...nextFilters, search: query })} />
          )}
        </div>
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
                <Link to="/listings/new">Create a listing</Link>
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
