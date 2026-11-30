import { createContext, useContext, useEffect, useMemo, useState } from "react";

const AuthContext = createContext(null);

async function requestAuth(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body),
  });
  const data = response.status === 204 ? {} : await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Authentication failed.");
  }
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(async (response) => {
        if (response.status === 401) return null;
        if (!response.ok) throw new Error("Unable to load your session.");
        return response.json();
      })
      .then((data) => {
        if (active) {
          setUser(data?.user || null);
          setLoading(false);
        }
      })
      .catch((error) => {
        console.error(error);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      signIn: async (username, password) => {
        const data = await requestAuth("/api/auth/login", { username, password });
        setUser(data.user);
      },
      signUp: async ({ username, email, firstName, lastName, password }) => {
        const data = await requestAuth("/api/auth/signup", {
          username,
          email,
          firstName,
          lastName,
          password,
        });
        setUser(data.user);
      },
      updateProfile: async (changes) => {
        const response = await fetch("/api/users/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(changes),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || "Unable to update your profile.");
        }
        setUser(data.user);
        return data.user;
      },
      updateProfileImage: async (file) => {
        const response = await fetch("/api/users/me/profile-image", {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          credentials: "same-origin",
          body: file,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.error || "Unable to update your profile picture.");
        }
        setUser(data.user);
        return data.user;
      },
      signOut: async () => {
        await requestAuth("/api/auth/logout", {});
        setUser(null);
      },
    }),
    [loading, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
