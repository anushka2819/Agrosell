// import { Navigate } from "react-router-dom";
// import { UserContext } from "../UserContext";
// import { useContext } from "react";
// export default function AccountPage() {
//     const {ready,user} = useContext(UserContext);
//     if(ready && user) return <Navigate to={'/login'} />;
//   return (

//     <div>
//       <h1>Account page here{user?.name} </h1>
//     </div>
//   )
// }

import { useContext, useState } from "react";
import { UserContext } from "../UserContext.jsx";
import { Navigate } from "react-router-dom";
import axios from "axios";
import AccountNav from "../Components/AccountNav.jsx";
import "./Account.css";

export default function AccountPage() {
  const [redirect, setRedirect] = useState(null);
  const { ready, user, setUser, profileError } = useContext(UserContext);

  async function logout() {
    await axios.post("/logout");
    setRedirect("/");
    setUser(null);
  }

  if (!ready) {
    return "Loading...";
  }

  if (profileError && !user) {
    return <p role="alert" className="p-4 text-red-700">{profileError}</p>;
  }

  if (ready && !user && !redirect) {
    return <Navigate to={"/login"} />;
  }

  if (redirect) {
    return <Navigate to={redirect} />;
  }

  const displayName = typeof user.name === "string" && user.name.trim()
    ? user.name.trim()
    : "Agrosell member";
  const roleLabels = {
    farmer: "Farmer",
    vendor: "Vendor",
    delivery: "Delivery agent",
  };
  const displayRole = roleLabels[user.role] || "Not specified";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <main className="account-profile">
      <AccountNav />
      <section className="account-profile-card" aria-labelledby="account-profile-title">
        <div className="account-profile-heading">
          <div className="account-profile-avatar" aria-hidden="true">{initials}</div>
          <div>
            <p className="account-profile-eyebrow">YOUR ACCOUNT</p>
            <h1 id="account-profile-title">Profile</h1>
            <p className="account-profile-intro">Your Agrosell account details.</p>
          </div>
        </div>

        <div className="account-profile-details">
          <div className="account-profile-detail">
            <span>Full name</span>
            <strong>{displayName}</strong>
          </div>
          <div className="account-profile-detail">
            <span>Email address</span>
            <strong>{user.email || "Not provided"}</strong>
          </div>
          <div className="account-profile-detail">
            <span>Role</span>
            <strong>{displayRole}</strong>
          </div>
        </div>

        <div className="account-profile-footer">
          <p>Signed in to Agrosell</p>
          <button type="button" onClick={logout} className="account-profile-logout">
            Log out
          </button>
        </div>
      </section>
    </main>
  );
}
