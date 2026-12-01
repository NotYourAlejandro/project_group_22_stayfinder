import { BrowserRouter, Routes, Route } from "react-router-dom";
import Header from "./components/Header.jsx";
import Listing from "./pages/listing.jsx";
import Home from "./pages/Home.jsx";
import Profile from "./pages/Profile.jsx";
import CreateReview from "./pages/CreateReview.jsx";
import CreateListing from "./pages/CreateListing.jsx";
import SignIn from "./pages/SignIn.jsx";
import SignUp from "./pages/SignUp.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext";
import "./App.css";

function AppRoutes() {
  const { user, signOut } = useAuth();
  return (
    <BrowserRouter>
      <Header showSearchBar={true} user={user} onLogout={signOut} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<SignIn />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/listings/new" element={<CreateListing />} />
        <Route path="/listings/:id" element={<Listing />} />
        <Route path="/listings/:id/review" element={<CreateReview />} />
        <Route path="/profile" element={<Profile user={user} />} />
        <Route path="/profile/:id" element={<Profile />} />
      </Routes>
    </BrowserRouter>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
