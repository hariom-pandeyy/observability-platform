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

const total = monitors.length;

const operational = monitors.filter(
  (monitor) => monitor.status === "UP"
).length;

const down = monitors.filter(
  (monitor) => monitor.status === "DOWN"
).length;

const allOperational = down === 0;
  return (

    
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "white",
        padding: "30px",
      }}
    >
<div
  style={{
    height: "70px",
    padding: "0 60px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottom: "1px solid #1e293b",
    background: "#0f172a",
  }}
>
  <h2 style={{ margin: 0, color: "white" }}>
    Observability
    <span style={{ color: "#7c3aed" }}>Pro</span>
  </h2>

  <a
  href="/"
  style={{
    color: "white",
    textDecoration: "none",
    background: "#7c3aed",
    padding: "10px 18px",
    borderRadius: "10px",
    fontWeight: "700",
  }}
>
  Back to Home
</a>
</div>
      <div
  style={{
    maxWidth: "1100px",
    margin: "0 auto",
  }}
>
  <div
    style={{
      textAlign: "center",
      marginBottom: "30px",
    }}
  >
    <h1
      style={{
        fontSize: "42px",
        marginBottom: "10px",
      }}
    >
      Status Page
    </h1>

    <p
      style={{
        color: "#94a3b8",
        fontSize: "18px",
      }}
    >
      Live uptime status of monitored services
    </p>
  </div>
  <div
  style={{
    display: "flex",
    gap: "20px",
    marginBottom: "30px",
    justifyContent: "center",
    flexWrap: "wrap",
  }}
>
  <div
    style={{
      background: "#1e293b",
      padding: "20px",
      borderRadius: "12px",
      minWidth: "180px",
      textAlign: "center",
    }}
  >
    <h3>Total Services</h3>
    <h2>{total}</h2>
  </div>

  <div
    style={{
      background: "#16a34a",
      padding: "20px",
      borderRadius: "12px",
      minWidth: "180px",
      textAlign: "center",
    }}
  >
    <h3>🟢 Operational</h3>
    <h2>{operational}</h2>
  </div>

  <div
    style={{
      background: "#dc2626",
      padding: "20px",
      borderRadius: "12px",
      minWidth: "180px",
      textAlign: "center",
    }}
  >
    <h3>🔴 Down</h3>
    <h2>{down}</h2>
  </div>
</div>
<div
  style={{
    background: allOperational
      ? "#16a34a"
      : "#dc2626",
    padding: "18px",
    borderRadius: "12px",
    textAlign: "center",
    marginBottom: "30px",
    fontWeight: "bold",
    fontSize: "18px",
  }}
>
  {allOperational
    ? "✅ All Systems Operational"
    : "⚠️ Some Systems Are Experiencing Issues"}
</div>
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
    <h3>
  🌐 {monitor.url}
</h3>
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
      <div
  style={{
    textAlign: "center",
    marginTop: "40px",
    color: "#94a3b8",
    fontSize: "14px",
  }}
>
  Powered by Observability Platform 🚀

  
</div>


    </div>

    
  );
  
  
}



export default PublicStatus;