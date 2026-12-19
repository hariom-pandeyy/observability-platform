import { io } from "socket.io-client";
import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config/api";
import { IncidentRcaPanel } from "../components/IncidentRcaPanel";
import { RunbookModal } from "../components/RunbookModal";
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
function Dashboard()  {
  const [monitors, setMonitors] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [url, setUrl] = useState("");
const [interval, setIntervalValue] = useState(60);
const [chartData, setChartData] = useState<any[]>([]);
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [lastUpdated, setLastUpdated] = useState("");
const [editingMonitor, setEditingMonitor] = useState<any>(null);
const [editUrl, setEditUrl] = useState("");
const [editInterval, setEditInterval] = useState(60);
const [incidentFilter, setIncidentFilter] = useState("ALL");
const [selectedMonitorId, setSelectedMonitorId] = useState<number | null>(null);
const [runbookModalOpen, setRunbookModalOpen] = useState(false);
const navigate = useNavigate();

const [logs, setLogs] = useState<any[]>([]);
const [isLoggedIn, setIsLoggedIn] = useState(
  !!localStorage.getItem("token")
);
const [authMode, setAuthMode] = useState<"login" | "register">("login");

  useEffect(() => {
    const socket = io(API_BASE_URL);

socket.on("connect", () => {
  console.log("Connected to websocket:", socket.id);
});

socket.on("monitor:update", (data) => {
  console.log("Realtime monitor update:", data);
});



    const fetchMonitors = async () => {

      
      
      console.log("Fetching monitors...");
      const token = localStorage.getItem("token");
      if (!token) {
  return;
}

      const res = await axios.get(`${API_BASE_URL}/api/monitors`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const monitorsWithStatus = await Promise.all(
  res.data.map(async (monitor: any) => {
    const statusRes = await axios.get(
      `${API_BASE_URL}/api/monitors/${monitor.id}/status`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const analyticsRes = await axios.get(
      `${API_BASE_URL}/api/monitors/${monitor.id}/analytics`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return {
      ...monitor,
      status: statusRes.data.status,
      analytics: analyticsRes.data,
    };
  })
);

      setMonitors(monitorsWithStatus);
      const incidentsRes = await axios.get(
  `${API_BASE_URL}/api/incidents`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);

setIncidents(incidentsRes.data);
if (res.data.length > 0) {
 const logsRes = await axios.get(
 `${API_BASE_URL}/api/monitors/${selectedMonitorId || res.data[0].id}/logs`,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);

  const formattedLogs = logsRes.data
    .slice(0, 10)
    .reverse()
    .map((log: any) => ({
      time: new Date(log.checked_at).toLocaleTimeString(),
      response: log.response_time || 0,
    }));

  setChartData(formattedLogs);
  setLogs(logsRes.data.slice(0, 10));
  setLastUpdated(new Date().toLocaleTimeString());
}
    };
    

  fetchMonitors();

const intervalId = setInterval(() => {
  fetchMonitors();
}, 10000);

return () => clearInterval(intervalId);
}, [selectedMonitorId]);
  const createMonitor = async () => {
  try {
    const token = localStorage.getItem("token");

    await axios.post(
      `${API_BASE_URL}/api/monitors`,
      {
        url,
        interval,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    window.location.reload();
  } catch (err) {
    console.error(err);
  }
};
const handleAuth = async () => {
  try {
    console.log("AUTH MODE:", authMode);
    const endpoint =
      authMode === "login"
        ? "login"
        : "register";

    const res = await axios.post(
      `${API_BASE_URL}/api/auth/${endpoint}`,
      {
        email,
        password,
      }
    );
if(authMode == "login"){
  localStorage.setItem("token",res.data.token);
  setIsLoggedIn(true);
  window.location.reload();

}
else{
  alert(res.data.message);
  setAuthMode("login");
  return;
}

  } catch (err:any) {
    console.error(err);

    alert(
      JSON.stringify(err.response?.data )
    );
  }
};
const logout = () => {
  localStorage.removeItem("token");
  setIsLoggedIn(false);
  window.location.reload();
};

const deleteMonitor = async (id: number) => {
  try {
    const token = localStorage.getItem("token");

    await axios.delete(
      `${API_BASE_URL}/api/monitors/${id}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    window.location.reload();
  } catch (err) {
    console.error(err);
  }
};


const updateMonitor = async () => {
  try {
    const token = localStorage.getItem("token");

    await axios.put(
      `${API_BASE_URL}/api/monitors/${editingMonitor.id}`,
      {
        url: editUrl,
        interval: editInterval,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    window.location.reload();
  } catch (err) {
    console.error(err);
  }
  
};

const filteredIncidents =
  incidentFilter === "ALL"
    ? incidents
    : incidents.filter(
        (incident) =>
          incident.status === incidentFilter
      );

if (!isLoggedIn) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "white",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <div
  style={{
    background: "#1e293b",
    padding: "36px",
    borderRadius: "18px",
    width: "420px",
    border: "1px solid #334155",
    boxShadow: "0 25px 60px rgba(0,0,0,0.45)",
  }}
> 
<div
  style={{
    fontSize: "42px",
    textAlign: "center",
    marginBottom: "10px",
  }}
>
  📡
</div>
<h2
  style={{
    textAlign: "center",
    fontSize: "30px",
    marginBottom: "8px",
  
  }}
>
  {authMode === "login" ? "Welcome Back" : "Create Account"}
</h2>

<p
  style={{
    textAlign: "center",
    color: "#94a3b8",
    marginBottom: "28px",
  }}
>
  {authMode === "login"
    ? "Login to manage your monitors"
    : "Start monitoring your services"}
</p>
        
    
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) =>
            setEmail(e.target.value)
          }
          style={{
            width: "100%",
            padding: "10px",
            marginBottom: "10px",
          }}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) =>
            setPassword(e.target.value)
          }
          style={{
            width: "100%",
            padding: "10px",
            marginBottom: "10px",
          }}
        />

        <button
        onMouseEnter={(e) => {
  e.currentTarget.style.transform = "translateY(-2px)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform = "translateY(0)";
}}
          onClick={handleAuth}
          style={{
  width: "100%",
  padding: "14px",
  background: "#2563eb",
  color: "white",
  border: "none",
  borderRadius: "10px",
  cursor: "pointer",
  fontSize: "15px",
  fontWeight: "bold",
  marginTop: "4px",
  transition: "all 0.3s ease",
  
}}
        >
        {authMode === "login" ? "Login →" : "Create Account →"}
        </button>

        <p>
  <a href="/forgot-password">
    Forgot Password?
  </a>
</p>

        <p
          style={{
            marginTop: "10px",
            cursor: "pointer",
          }}
          onClick={() =>{
            localStorage.removeItem("token");
            setIsLoggedIn(false);
            setAuthMode(
              authMode === "login"
                ? "register"
                : "login"
            );
          }}
        >
          Switch to{" "}
          {authMode === "login"
            ? "Register"
            : "Login"}
        </p>
      </div>
    </div>
  );
}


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
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "25px",
  }}
>
  <div>
    <h1 style={{ fontSize: "32px", margin: 0 }}>
      Observability Dashboard
    </h1>
    <p style={{ color: "#94a3b8", marginTop: "6px" }}>
      Monitor your websites and services
    </p>
  </div>

  <div style={{ textAlign: "right" }}>
    <button
  onClick={() => setRunbookModalOpen(true)}
  style={{
    background: "linear-gradient(135deg, #2563eb, #7c3aed)",
    color: "white",
    border: "none",
    padding: "10px 18px",
    borderRadius: "10px",
    cursor: "pointer",
    marginRight: "10px",
    fontWeight: "600",
  }}
>
  📚 Runbooks (AI RAG)
</button>
    <button
  onClick={() => navigate("/profile")}
  style={{
    background: "#2563eb",
    color: "white",
    border: "none",
    padding: "10px 18px",
    borderRadius: "10px",
    cursor: "pointer",
    marginRight: "10px",
    fontWeight: "600",
  }}
>
  Profile
</button>
    <button
      onClick={logout}
      style={{
        background: "#dc2626",
        color: "white",
        border: "none",
        padding: "10px 18px",
        borderRadius: "10px",
        cursor: "pointer",
        marginBottom: "8px",
      }}
    >
      Logout
    </button>

    <p style={{ color: "#94a3b8", margin: 0 }}>
      Last updated: {lastUpdated}
    </p>
  </div>
</div>
<div
  style={{
    background: "#1e293b",
    padding: "18px 22px",
    borderRadius: "14px",
    border: "1px solid #334155",
    marginBottom: "30px",
  }}
>
  <h2 style={{ margin: "0 0 15px 0", fontSize: "20px" , textAlign:"left" }}>
    Add New Monitor
  </h2>
      <div style={formStyle}>
  <input
    type="text"
    placeholder="Enter website URL"
    value={url}
    onChange={(e) => setUrl(e.target.value)}
    style={inputStyle}
  />

  <input
    type="number"
    placeholder="Interval seconds"
    value={interval}
    onChange={(e) => setIntervalValue(Number(e.target.value))}
    style={inputStyle}
  />

  <button onClick={createMonitor} style={buttonStyle}>
    Add Monitor
  </button>
  
</div>
</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "20px", marginBottom: "30px" }}>
        <div style={cardStyle}>
          <h3>📊 Total Monitors</h3>
          <h2>{monitors.length}</h2>
        </div>

        <div style={cardStyle}>
         <h3>🟢 Up Monitors</h3>
          <h2 style={{ color: "#22c55e" }}>
            {monitors.filter((m) => m.status === "UP").length}
          </h2>
        </div>

        <div style={cardStyle}>
         <h3>🔴 Down Monitors</h3>
          <h2 style={{ color: "#ef4444" }}>
            {monitors.filter((m) => m.status === "DOWN").length}
          </h2>
        </div>
      </div>
     <div
  style={{
    display: "flex",
    alignItems: "center",
    gap: "15px",
    marginBottom: "20px",
  }}
>
  <h2
    style={{
      margin: 0,
    }}
  >
    Response Time Analytics
  </h2>

  <select
    value={selectedMonitorId || ""}
    onChange={(e) =>
      setSelectedMonitorId(Number(e.target.value))
    }
    style={{
      padding: "10px",
      borderRadius: "8px",
      background: "#1e293b",
      color: "white",
      border: "1px solid #334155",
    }}
  >
    <option value="">Select Monitor</option>

    {monitors.map((monitor) => (
      <option key={monitor.id} value={monitor.id}>
        {monitor.url}
      </option>
    ))}
  </select>
</div>
<div
  style={{
    background: "#1e293b",
    padding: "20px",
    borderRadius: "12px",
    border: "1px solid #334155",
    marginBottom: "30px",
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
<div
  style={{
    background: "#1e293b",
    padding: "20px",
    borderRadius: "14px",
    border: "1px solid #334155",
    marginBottom: "30px",
  }}
>
  <h2
    style={{
      margin: "0 0 18px 0",
      fontSize: "22px",
      textAlign: "left",
    }}
  >
    Recent Logs
  </h2>

  <div
    style={{
      display: "grid",
      gridTemplateColumns: "1.5fr 1fr 1fr",
      color: "#38bdf8",
      fontWeight: "bold",
      marginBottom: "12px",
    }}
  >
    <span>Timestamp</span>
    <span>Status</span>
    <span style={{ textAlign: "right" }}>Response</span>
  </div>

  {logs.map((log) => (
    <div
      key={log.id}
      style={{
        display: "grid",
        gridTemplateColumns: "1.5fr 1fr 1fr",
        padding: "12px 0",
        borderTop: "1px solid #334155",
        alignItems: "center",
      }}
    >
      <span>{new Date(log.checked_at).toLocaleString()}</span>

      <span
        style={{
          color:
            log.status === "UP" ? "#22c55e" : "#ef4444",
          fontWeight: "bold",
        }}
      >
        {log.status}
      </span>

      <span style={{ textAlign: "right" }}>
        {log.response_time || 0}ms
      </span>
    </div>
  ))}
</div  ><h2
  style={{
    marginBottom: "20px",
    textAlign: "left",
  }}
>
  🚨 Incidents
</h2>

<div
  style={{
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
  }}
>
  <button
  onClick={() => setIncidentFilter("ALL")}
  style={{
    background:
      incidentFilter === "ALL"
        ? "#2563eb"
        : "#1e293b",
    color: "white",
    border: "1px solid #334155",
    padding: "8px 16px",
    borderRadius: "999px",
    cursor: "pointer",
    fontWeight: "bold",
  }}
>
  All
</button>

 <button
  onClick={() => setIncidentFilter("OPEN")}
  style={{
    background:
      incidentFilter === "OPEN"
        ? "#ef4444"
        : "#1e293b",
    color: "white",
    border: "1px solid #334155",
    padding: "8px 16px",
    borderRadius: "999px",
    cursor: "pointer",
    fontWeight: "bold",
  }}
>
  Open
</button>
<button
  onClick={() => setIncidentFilter("RESOLVED")}
  style={{
    background:
      incidentFilter === "RESOLVED"
        ? "#22c55e"
        : "#1e293b",
    color: "white",
    border: "1px solid #334155",
    padding: "8px 16px",
    borderRadius: "999px",
    cursor: "pointer",
    fontWeight: "bold",
  }}
>
  Resolved
</button>
</div>

<div 
style={{ display: "grid", gap: "15px", marginBottom: "30px" , transition: "all 0.2s ease",}}>
  {incidents.length === 0 ? (
    <div style={monitorCardStyle}>
      <h3>No incidents 🎉</h3>
    </div>
  ) : (
    filteredIncidents.map((incident) => (
      <div
      onMouseEnter={(e) => {
  e.currentTarget.style.transform =
    "translateY(-3px)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform =
    "translateY(0px)";
}} key={incident.id} style={monitorCardStyle}>
        <div>
  <h3
  
  style={{
    margin: 0,
    fontSize: "22px",
  }}
>
  {incident.url}
</h3>
         <p
  style={{
    color: "#94a3b8",
    marginTop: "10px",
  }}
>
  Started: {new Date(
    incident.started_at
  ).toLocaleString()}
</p>
        </div>

        <span
        onMouseEnter={(e) => {
  e.currentTarget.style.transform =
    "scale(1.05)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform =
    "scale(1)";
}}
          style={{
  background:
    incident.status === "OPEN"
      ? "#ef4444"
      : "#22c55e",
  color: "white",
  border: "none",
  padding: "10px 16px",
  borderRadius: "999px",
  fontSize: "12px",
  fontWeight: "bold",
  letterSpacing: "0.5px",
  cursor: "pointer",
  transition: "all 0.2s ease",
}}
        >
          {incident.status}
        </span>

        <IncidentRcaPanel
          incidentId={incident.id}
          incidentStatus={incident.status}
        />

      </div>
    ))
  )}
</div>

      <h2 style={{ marginBottom: "15px" }}>Monitors</h2>
<div style={{ minHeight: "100vh", background: "#0f172a", color: "white", padding: "30px" }}>
  {monitors.map((monitor) => (
    <div
  key={monitor.id}
  style={{
    ...monitorCardStyle,
    cursor: "pointer",
  }}
  onMouseEnter={(e) => {
  e.currentTarget.style.transform =
    "translateY(-4px)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform =
    "translateY(0px)";
}}
  onClick={() => navigate(`/monitor/${monitor.id}`)}
>
      <div style={{ textAlign: "left" }}>
  <h3>{monitor.url}</h3>

        <p>ID: {monitor.id}</p>

        <p style={{ color: "#94a3b8" }}>
          Interval: {monitor.interval_seconds}s
        </p>

        <p style={{ color: "#94a3b8" }}>
  Uptime:{" "}
  <span
    style={{
      color:
        parseFloat(monitor.analytics?.uptime) >= 90
          ? "#22c55e"
          : "#ef4444",
      fontWeight: "bold",
    }}
  >
    {monitor.analytics?.uptime}
  </span>
</p>

        <p style={{ color: "#94a3b8" }}>
          Avg Response: {monitor.analytics?.avgResponse}
        </p>
        {editingMonitor?.id === monitor.id && (
  <div 
       onClick={(e)=>e.stopPropagation()}   style={{ marginTop: "15px" }}>
    <input
      type="text"
      value={editUrl}
      onChange={(e) => setEditUrl(e.target.value)}
      style={inputStyle}
    />

    <input
      type="number"
      value={editInterval}
      onChange={(e) => setEditInterval(Number(e.target.value))}
      style={{
        ...inputStyle,
        marginLeft: "10px",
      }}
    />

    <button
      onClick={(e) => {
        e.stopPropagation();
        updateMonitor();
      }}
      style={{
        ...buttonStyle,
        marginLeft: "10px",
      }}
    >
      Save
    </button>

    <button
      onClick={(e) => {
        e.stopPropagation();
        setEditingMonitor(null);
      }}
      style={{
        ...buttonStyle,
        background: "#64748b",
        marginLeft: "10px",
      }}
    >
      Cancel
    </button>
  </div>
)}
      </div>
<div
  style={{
    display: "flex",
    gap: "10px",
    alignItems: "center",
    flexWrap: "wrap",
  }}
>
        <span
          style={{
            ...statusBadgeStyle,
            background:
              monitor.status === "UP"
                ? "#16a34a"
                : monitor.status === "DOWN"
                ? "#dc2626"
                : "#64748b",
          }}
        >
          {monitor.status === "UP"
  ? "🟢 UP"
  : monitor.status === "DOWN"
  ? "🔴 DOWN"
  : "⚪ UNKNOWN"}
        </span>
        <button
        onMouseEnter={(e) => {
  e.currentTarget.style.transform = "scale(1.05)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform = "scale(1)";
}}
  onClick={(e) => {
    e.stopPropagation();
    console.log("Edit clicked");
    setEditingMonitor(monitor);
    setEditUrl(monitor.url);
    setEditInterval(monitor.interval_seconds);
  }}
 style={{
  background: "#2563eb",
  color: "white",
  border: "none",
  padding: "10px 18px",
  borderRadius: "999px",
  cursor: "pointer",
  fontSize: "12px",
  fontWeight: "bold",
  transition: "all 0.2s ease",
}}
>
 ✏️ Edit
</button>
    

        <button
        onMouseEnter={(e) => {
  e.currentTarget.style.transform = "scale(1.05)";
}}

onMouseLeave={(e) => {
  e.currentTarget.style.transform = "scale(1)";
}}
        onClick={(e) => {
  e.stopPropagation();

  const confirmed = window.confirm(
    "Are you sure you want to delete this monitor?"
  );

  if (confirmed) {
    deleteMonitor(monitor.id);
  }
}}style={{
  background: "#ef4444",
  color: "white",
  border: "none",
  padding: "10px 18px",
  borderRadius: "999px",
  cursor: "pointer",
  fontSize: "12px",
  fontWeight: "bold",
  transition: "all 0.2s ease",
}}
        >
          🗑 Delete
        </button>
      </div>
    </div>
  ))}
</div>
      <RunbookModal
        open={runbookModalOpen}
        onClose={() => setRunbookModalOpen(false)}
        monitors={monitors}
      />
      <AiCopilotDrawer selectedMonitorId={selectedMonitorId} />
      </div>
    
  );
}
const formStyle: React.CSSProperties = {
  display: "flex",
  gap: "12px",
  marginBottom: "0",
  alignItems: "center",
};
const inputStyle: React.CSSProperties = {
  padding: "10px",
  borderRadius: "8px",
  border: "1px solid #334155",
  background: "#0f172a",
  color: "white",
  outline: "none",
};

const buttonStyle: React.CSSProperties = {
  padding: "10px 20px",
  borderRadius: "8px",
  border: "none",
  background: "#2563eb",
  color: "white",
  cursor: "pointer",
};

const cardStyle: React.CSSProperties = {
  background: "#1e293b",
  padding: "20px",
  borderRadius: "12px",
  border: "1px solid #334155",
  transition: "all 0.2s ease",
boxShadow: "0 8px 20px rgba(0,0,0,0.25)",
};

const monitorCardStyle: React.CSSProperties = {
  background: "#1e293b",
  padding: "20px",
  borderRadius: "12px",
  border: "1px solid #334155",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  width: "100%",
  boxSizing: "border-box",
  textAlign: "left",

  flexWrap: "wrap",
  gap: "12px",
  overflow: "hidden",
  transition: "all 0.2s ease",
};
const statusBadgeStyle: React.CSSProperties = {
  color: "white",
  padding: "5px 5px",
  borderRadius: "999px",
  fontSize: "12px",
  fontWeight: "bold",
  textAlign: "center",
  minWidth: "90px",
};


export default Dashboard;