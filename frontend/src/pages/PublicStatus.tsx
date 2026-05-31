import { useEffect, useState } from "react";
import axios from "axios";
function PublicStatus() {
    const [monitors, setMonitors] = useState<any[]>([]);
    useEffect(() => {
  const fetchPublicStatus = async () => {
    try {
      const res = await axios.get(
        "https://observability-platform-xzrf.onrender.com/api/monitors/public/status"
      );

      setMonitors(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  fetchPublicStatus();
}, []);
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "white",
        padding: "30px",
      }}
    >
      <h1>Public Status Page</h1>
    {monitors.map((monitor) => (
  <div
    key={monitor.id}
    style={{
      background: "#1e293b",
      padding: "15px",
      borderRadius: "10px",
      marginTop: "10px",
    }}
  >
    <h3>{monitor.url}</h3>
    <span
  style={{
    background:
      monitor.status === "UP"
        ? "#16a34a"
        : "#dc2626",
    color: "white",
    padding: "6px 12px",
    borderRadius: "8px",
    fontSize: "12px",
    fontWeight: "bold",
  }}
>
  {monitor.status === "UP" ? "Operational" : "Down"}
</span>

    <p>
      Check Interval: {monitor.interval_seconds}s
    </p>
  </div>
))}
    </div>
  );
}

export default PublicStatus;