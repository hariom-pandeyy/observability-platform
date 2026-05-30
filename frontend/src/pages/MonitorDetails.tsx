import { useParams, useNavigate } from "react-router-dom";

function MonitorDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "white",
        padding: "30px",
      }}
    >
      <button
        onClick={() => navigate("/")}
        style={{
          background: "#2563eb",
          color: "white",
          border: "none",
          padding: "8px 14px",
          borderRadius: "8px",
          cursor: "pointer",
          marginBottom: "20px",
        }}
      >
        Back to Dashboard
      </button>

      <h1>Monitor Details</h1>

      <p>Monitor ID: {id}</p>
    </div>
  );
}

export default MonitorDetails;