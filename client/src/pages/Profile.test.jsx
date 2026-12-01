import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import Profile from "./Profile";

const profile = {
  id: 7,
  username: "host",
  firstName: "Alex",
  lastName: "Host",
  city: "Bend",
  bio: "A local host.",
  listings: [
    {
      id: 12,
      name: "Lakeside cabin",
      price: 175,
      location: "Bend, OR",
      propertySize: 900,
      bedCount: 2,
      bathCount: 1,
      description: "A quiet place by the lake.",
      images: [],
      amenities: [],
      ratingSummary: { propertyRating: null, reviewCount: 0 },
    },
  ],
};

beforeEach(() => {
  window.confirm = jest.fn(() => true);
  global.fetch = jest.fn((url, options = {}) => {
    if (url === "/api/auth/me") {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ user: { id: profile.id, username: profile.username } }),
      });
    }
    if (url === `/api/users/${profile.id}`) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(profile) });
    }
    if (url === `/api/listings/${profile.listings[0].id}` && options.method === "DELETE") {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ message: "Listing deleted successfully." }),
      });
    }
    return Promise.resolve({ ok: false, json: () => Promise.resolve({ error: "Request failed." }) });
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

function renderOwnProfile() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[`/profile/${profile.id}`]}>
        <Routes>
          <Route path="/profile/:id" element={<Profile />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

test("deletes an owned listing and removes its card from the profile", async () => {
  renderOwnProfile();

  const deleteButton = await screen.findByRole("button", { name: "Delete Lakeside cabin" });
  const listingCard = screen.getByRole("link", { name: /Lakeside cabin/ });
  expect(deleteButton.closest(".listing-card-with-actions")).toContainElement(listingCard);
  fireEvent.click(deleteButton);

  expect(window.confirm).toHaveBeenCalledWith('Delete "Lakeside cabin"? This cannot be undone.');
  expect(global.fetch).toHaveBeenCalledWith("/api/listings/12", {
    method: "DELETE",
    credentials: "same-origin",
  });
  expect(await screen.findByText("This user has not created any listings.")).toBeInTheDocument();
});

test("keeps the listing visible and reports an API error", async () => {
  global.fetch.mockImplementation((url, options = {}) => {
    if (url === "/api/auth/me") {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ user: { id: profile.id, username: profile.username } }),
      });
    }
    if (url === `/api/users/${profile.id}`) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(profile) });
    }
    if (url === `/api/listings/${profile.listings[0].id}` && options.method === "DELETE") {
      return Promise.resolve({
        ok: false,
        json: () => Promise.resolve({ error: "Listing not found." }),
      });
    }
    return Promise.resolve({ ok: false, json: () => Promise.resolve({ error: "Request failed." }) });
  });

  renderOwnProfile();
  fireEvent.click(await screen.findByRole("button", { name: "Delete Lakeside cabin" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Listing not found.");
  expect(screen.getByText("Lakeside cabin")).toBeInTheDocument();
});
