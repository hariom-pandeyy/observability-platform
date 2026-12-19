import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config/api";
import { IncidentRcaPanel } from "../components/IncidentRcaPanel";
import { AiCopilotDrawer } from "../components/AiCopilotDrawer";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

function MonitorDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [monitor, setMonitor] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [logs, setLogs] = useState<any[]>([]);
const [chartData, setChartData] = useState<any[]>([]);
const [incidents, setIncidents] = useState<any[]>([]);
const [lastChecked, setLastChecked] = useState("");
const [analytics, setAnalytics] = useState<any>(null);
  useEffect(() => {
  const fetchMonitor = async () => {
    try {
      const token = localStorage.getItem("token");

      const res = await axios.get(
        `${API_BASE_URL}/api/monitors`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const selectedMonitor = res.data.find(
        (m: any) => m.id === Number(id)
      );

      setMonitor(selectedMonitor);


      const statusRes = await axios.get(
  `${API_BASE_URL}/api/monitors/${id}/status`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);


setStatus(statusRes.data.status);

const analyticsRes = await axios.get(
  `${API_BASE_URL}/api/monitors/${id}/analytics`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);


setAnalytics(analyticsRes.data);
const logsRes = await axios.get(
  `${API_BASE_URL}/api/monitors/${id}/logs`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);

setLogs(logsRes.data.slice(0, 10));
if (logsRes.data.length > 0) {
  setLastChecked(
    new Date(logsRes.data[0].checked_at).toLocaleString()
  );
}
const formattedLogs = logsRes.data
  .slice(0, 10)
  .reverse()
  .map((log: any) => ({
    time: new Date(log.checked_at).toLocaleTimeString(),
    response: log.response_time || 0,
  }));

setChartData(formattedLogs);
const incidentsRes = await axios.get(
  `${API_BASE_URL}/api/incidents`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);

const monitorIncidents = incidentsRes.data.filter(
  (incident: any) =>
    incident.monitor_id === Number(id)
);

setIncidents(monitorIncidents);
    } catch (err) {
      console.error(err);
    }
  };
const interval = setInterval(() => {
    fetchMonitor();
  }, 5000);

  return () => clearInterval(interval);
}, [id]);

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

      <h1
  style={{
    fontSize: "42px",
    marginBottom: "10px",
  }}
>
  Monitor Details
</h1>

    <p style={{ color: "#94a3b8" }}>
  Monitor ID: #{id}
</p>

{monitor && (
  <>

  <div
  style={{
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: "16px",
    padding: "24px",
    marginTop: "20px",
    marginBottom: "24px",
  }}
>
   <h2
  style={{
    wordBreak: "break-all",
    color: "#38bdf8",
    marginBottom: "12px",
  }}
>
  🌐 {monitor.url}
</h2>
   <p style={{ color: "#94a3b8" }}>
  ⏱️ Interval: {monitor.interval_seconds}s
</p>

    <div
  style={{
    marginTop: "10px",
    marginBottom: "10px",
  }}
>
  <span
    style={{
      background:
        status === "UP"
          ? "#16a34a"
          : "#dc2626",
      color: "white",
      padding: "6px 12px",
      borderRadius: "8px",
      fontSize: "13px",
      fontWeight: "bold",
    }}
  >
    {status}
  </span>
  <p>Last Checked: {lastChecked}</p>
</div>

   {analytics && (
  <div
    style={{
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit, minmax(180px, 1fr))",
      gap: "15px",
      marginTop: "20px",
    }}
  >
    <div
    onMouseEnter={(e) => {
  e.currentTarget.style.transform =
    "translateY(-5px)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform =
    "translateY(0)";
}}
      style={{
        background: "#0f172a",
        border: "1px solid #334155",
        borderRadius: "12px",
        padding: "16px",
        transition: "all 0.3s ease",
        cursor: "pointer",
      }}
    >
      <p style={{ color: "#94a3b8" }}>
        Uptime
      </p>
      <h2>{analytics.uptime}</h2>
    </div>

    <div
    onMouseEnter={(e) => {
  e.currentTarget.style.transform =
    "translateY(-5px)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform =
    "translateY(0)";
}}
      style={{
        background: "#0f172a",
        border: "1px solid #334155",
        borderRadius: "12px",
        padding: "16px",
        transition: "all 0.3s ease",
       cursor: "pointer",
      }}
    >
      <p style={{ color: "#94a3b8" }}>
        Avg Response
      </p>
      <h2>{analytics.avgResponse}</h2>
    </div>

    <div
    onMouseEnter={(e) => {
  e.currentTarget.style.transform =
    "translateY(-5px)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform =
    "translateY(0)";
}}
      style={{
        background: "#0f172a",
        border: "1px solid #334155",
        borderRadius: "12px",
        padding: "16px",
        transition: "all 0.3s ease",
        cursor: "pointer",
      }}
    >
      <p style={{ color: "#94a3b8" }}>
        Total Checks
      </p>
      <h2>{analytics.totalChecks}</h2>
    </div>
  </div>
)}
    </div>
  </>
)}
<h2 style={{ marginTop: "30px" }}>
  📈 Response Time Chart
</h2>

<div
  style={{
    background: "#1e293b",
    padding: "20px",
    borderRadius: "12px",
    border: "1px solid #334155",
    marginTop: "15px",
    height: "300px",
  }}
>
 <ResponsiveContainer width="100%" height={260}>
    <AreaChart data={chartData}>
    <CartesianGrid
    strokeDasharray="3.3"
    stroke="#334155"
    />
      <XAxis dataKey="time"
      stroke="#64748b" />
      <YAxis
       stroke="#64748b" />
      <Tooltip
      contentStyle={{
        background: "#1e293b",
        border:"1px solid #334155",
        borderRadius:"10px",
        color:"white",
      }} />
      <Area
        type="monotone"
        dataKey="response"
        stroke="#38bdf8"
        fill="#38bdf8"
        fillOpacity={0.25}
        strokeWidth={2}
        dot={{
          r:4,
          fill:"#38bdf8",
        }}
        activeDot={{
          r:8,
        }}
      />
    </AreaChart>
  </ResponsiveContainer>
</div>

<h2 style={{ marginTop: "30px" }}>
  📋 Recent Logs
</h2>

<div
  style={{
    background: "#1e293b",
    padding: "20px",
    borderRadius: "12px",
    border: "1px solid #334155",
    marginTop: "15px",
  }}
>
    <div
  style={{
    display: "flex",
    justifyContent: "space-between",
    fontWeight: "bold",
    paddingBottom: "10px",
    borderBottom: "2px solid #475569",
    marginBottom: "10px",
  }}
>
  <span>Timestamp</span>
  <span>Status</span>
  <span>Response</span>
</div>
  {logs.map((log) => (
    <div
      key={log.id}
      style={{
        display: "flex",
        justifyContent: "space-between",
        padding: "10px 0",
        borderBottom: "1px solid #334155",
      }}
    >
      <span>{new Date(log.checked_at).toLocaleString()}</span>
      <span
  style={{
    background:
      log.status === "UP"
        ? "#16a34a"
        : "#dc2626",
    color: "white",
    padding: "4px 10px",
    borderRadius: "6px",
    fontSize: "12px",
    fontWeight: "bold",
  }}
>
  {log.status}
</span>
      <span>{log.response_time || 0}ms</span>
    </div>
  ))}
  
</div>
<h2 style={{ marginTop: "30px" }}>
  🚨 Incident History
</h2>
<div
  style={{
    background: "#1e293b",
    padding: "20px",
    borderRadius: "12px",
    border: "1px solid #334155",
    marginTop: "15px",
  }}
>
  {incidents.length === 0 ? (
    <p>No incidents for this monitor 🎉</p>
  ) : (
    incidents.map((incident) => (
      <div
        key={incident.id}
        style={{
          padding: "12px 0",
          borderBottom: "1px solid #334155",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <span>
            Started: {new Date(incident.started_at).toLocaleString()}
          </span>

         <span
    style={{
      background:
        incident.status === "OPEN"
          ? "#dc2626"
          : "#16a34a",
      color: "white",
      padding: "4px 10px",
      borderRadius: "6px",
      fontSize: "12px",
      fontWeight: "bold",
    }}
  >
    {incident.status}
  </span>

          <span>
            {incident.resolved_at
              ? `Resolved: ${new Date(incident.resolved_at).toLocaleString()}`
              : "Not resolved"}
          </span>
        </div>

        <IncidentRcaPanel
          incidentId={incident.id}
          incidentStatus={incident.status}
        />
      </div>
    ))
  )}
</div>
      <AiCopilotDrawer selectedMonitorId={Number(id) || null} />
    </div>
  );
  
}

export default MonitorDetails;