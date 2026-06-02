import { useState } from "react";
import axios from "axios";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async () => {
    const res = await axios.post(
      "https://observability-platform-xzrf.onrender.com/api/auth/forgot-password",
      { email }
    );

    setMessage(res.data.message);
  };

  return (
    <div>
      <h1>Forgot Password</h1>

      <input
        type="email"
        placeholder="Enter your email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <button onClick={handleSubmit}>
        Send Reset Link
      </button>

      <p>{message}</p>
    </div>
  );
}