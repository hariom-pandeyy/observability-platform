import { useEffect, useState } from "react";
import axios from "axios";




function Profile() {
const [profile, setProfile] = useState<any>(null);
useEffect(() => {
  const fetchProfile = async () => {
    try {
      const token = localStorage.getItem("token");

      const res = await axios.get(
       `https://observability-platform-xzrf.onrender.com/api/auth/me`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setProfile(res.data);
    } catch (error) {
  console.error(error);
  alert("Profile API failed");
}
  };

  fetchProfile();
}, []);

if (!profile) {
  return (
    <div style={{ minHeight: "100vh", background: "#0f172a", color: "white", padding: "32px" }}>
      Loading profile...
    </div>
  );
}

  return (
    <div
  style={{
    minHeight: "100vh",
    background: "#0f172a",
    color: "white",
    padding: "32px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  }}
>
      <h1>User Profile</h1>
      <p>Manage your account details and platform activity.</p>

      <div style={{
        marginTop: "30px",
        background: "#1e293b",
        border: "1px solid #334155",
        borderRadius: "16px",
        padding: "24px",
        maxWidth: "700px",
        width: "100%",
      }}>
        <p><b>Email:</b> {profile.user.email}</p>
<p><b>User ID:</b> {profile.user.id}</p>
<p><b>Joined:</b> {new Date(profile.user.created_at).toLocaleDateString()}</p>
      </div>
      <div
  style={{
    display: "flex",
    gap: "20px",
    marginTop: "30px",
    flexWrap: "wrap",
    justifyContent: "center",
  }}
>
 <div
  style={{
  background: "linear-gradient(135deg, #7c3aed, #2563eb)",
  padding: "24px",
  borderRadius: "16px",
  minWidth: "180px",
  textAlign: "center",
  color: "white",
  boxShadow: "0 10px 30px rgba(124,58,237,0.35)",
}}
>
  <h3 style={{ marginBottom: "10px" }}>Monitors</h3>
<h1 style={{ margin: 0 }}>{profile.stats.totalMonitors}</h1>
</div>

<div
  style={{
  background: "linear-gradient(135deg, #ec4899, #7c3aed)",
  padding: "24px",
  borderRadius: "16px",
  minWidth: "180px",
  textAlign: "center",
  color: "white",
  boxShadow: "0 10px 30px rgba(236,72,153,0.35)",
}}
>
  <h3>Incidents</h3>
  <h1>{profile.stats.totalIncidents}</h1>
</div>

<div
 style={{
  background: "linear-gradient(135deg, #06b6d4, #2563eb)",
  padding: "24px",
  borderRadius: "16px",
  minWidth: "180px",
  textAlign: "center",
  color: "white",
  boxShadow: "0 10px 30px rgba(6,182,212,0.35)",
}}
>
  <h3>Member Since</h3>
  <h1>{new Date(profile.user.created_at).getFullYear()}</h1>
</div>
</div>
    </div>
  );
}

export default Profile;