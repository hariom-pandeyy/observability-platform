import { useState } from "react";
import axios from "axios";

function ResetPassword() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  const token = new URLSearchParams(window.location.search).get("token");

  const resetPassword = async () => {
    try {
      const res = await axios.post(
        "https://observability-platform-xzrf.onrender.com/api/auth/reset-password",
        {
          token,
          password,
        }
      );

      setMessage(res.data.message);
    } catch (err: any) {
      setMessage(err.response?.data?.message || "Reset failed");
    }
  };

  return (
    <div style={{ padding: "40px", color: "white" }}>
      <h1>Reset Password</h1>

      <input
        type="password"
        placeholder="Enter new password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      <button onClick={resetPassword}>
        Reset Password
      </button>

      <p>{message}</p>
    </div>
  );
}

export default ResetPassword;