import { io } from "socket.io-client";
import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

import {
  LineChart,
  Line,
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
const [selectedMonitorId, setSelectedMonitorId] = useState<number | null>(null);
const navigate = useNavigate();

const [logs, setLogs] = useState<any[]>([]);
const [isLoggedIn, setIsLoggedIn] = useState(
  !!localStorage.getItem("token")
);
const [authMode, setAuthMode] = useState<"login" | "register">("login");

  useEffect(() => {
    const socket = io("https://observability-platform-xzrf.onrender.com");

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

      const res = await axios.get("https://observability-platform-xzrf.onrender.com/api/monitors", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const monitorsWithStatus = await Promise.all(
  res.data.map(async (monitor: any) => {
    const statusRes = await axios.get(
      `https://observability-platform-xzrf.onrender.com/api/monitors/${monitor.id}/status`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const analyticsRes = await axios.get(
      `https://observability-platform-xzrf.onrender.com/api/monitors/${monitor.id}/analytics`,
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
  "https://observability-platform-xzrf.onrender.com/api/incidents",
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
);

setIncidents(incidentsRes.data);
if (res.data.length > 0) {
 const logsRes = await axios.get(
 `https://observability-platform-xzrf.onrender.com/api/monitors/${selectedMonitorId || res.data[0].id}/logs`,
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
      "https://observability-platform-xzrf.onrender.com/api/monitors",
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
      `https://observability-platform-xzrf.onrender.com/api/auth/${endpoint}`,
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
      `https://observability-platform-xzrf.onrender.com/api/monitors/${id}`,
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
      `https://observability-platform-xzrf.onrender.com/api/monitors/${editingMonitor.id}`,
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
          padding: "30px",
          borderRadius: "12px",
          width: "350px",
        }}
      >
        <h2>
          {authMode === "login"
            ? "Login"
            : "Register"}
        </h2>
        
    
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
          onClick={handleAuth}
          style={{
            width: "100%",
            padding: "10px",
            background: "#2563eb",
            color: "white",
            border: "none",
            cursor: "pointer",
          }}
        >
          {authMode === "login"
            ? "Login"
            : "Register"}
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
    
    <div style={{ minHeight: "100vh", background: "#0f172a", color: "white", padding: "30px" }}>
      <h1 style={{ fontSize: "42px", marginBottom: "30px" }}>
        Observability Dashboard
      </h1>
      <button
  onClick={logout}
  style={{
    background: "#dc2626",
    color: "white",
    border: "none",
    padding: "8px 14px",
    borderRadius: "8px",
    cursor: "pointer",
    marginBottom: "20px",
  }}
>
  Logout
</button>
<p
  style={{
    color: "#94a3b8",
    marginBottom: "20px",
  }}
>
  Last updated: {lastUpdated}
</p>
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
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "20px", marginBottom: "30px" }}>
        <div style={cardStyle}>
          <h3>Total Monitors</h3>
          <h2>{monitors.length}</h2>
        </div>

        <div style={cardStyle}>
          <h3>Up Monitors</h3>
          <h2 style={{ color: "#22c55e" }}>
            {monitors.filter((m) => m.status === "UP").length}
          </h2>
        </div>

        <div style={cardStyle}>
          <h3>Down Monitors</h3>
          <h2 style={{ color: "#ef4444" }}>
            {monitors.filter((m) => m.status === "DOWN").length}
          </h2>
        </div>
      </div>
      <select
  value={selectedMonitorId || ""}
  onChange={(e) => setSelectedMonitorId(Number(e.target.value))}
  style={{
    padding: "10px",
    borderRadius: "8px",
    background: "#1e293b",
    color: "white",
    border: "1px solid #334155",
    marginBottom: "20px",
  }}
>
  <option value="">Select Monitor</option>

  {monitors.map((monitor) => (
    <option key={monitor.id} value={monitor.id}>
      {monitor.url}
    </option>
  ))}
</select>
      <h2 style={{ marginBottom: "15px" }}>
  Response Time Chart
</h2>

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
  <ResponsiveContainer width="100%" height="100%">
    <LineChart data={chartData}>
      <XAxis dataKey="time" />
      <YAxis />
      <Tooltip />
      <Line
        type="monotone"
        dataKey="response"
        stroke="#38bdf8"
        strokeWidth={2}
      />
    </LineChart>
  </ResponsiveContainer>
</div>
<h2 style={{ marginBottom: "15px" }}>
  Recent Logs
</h2>
<div
  style={{
    display: "flex",
    justifyContent: "space-between",
    fontWeight: "bold",
    marginBottom: "10px",
    color: "#38bdf8",
  }}
>
  <span>Timestamp</span>
  <span>Status</span>
  <span>Response</span>
</div>

<div
  style={{
    background: "#1e293b",
    padding: "20px",
    borderRadius: "12px",
    border: "1px solid #334155",
    marginBottom: "30px",
  }}
>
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
      <span>{log.status}</span>
      <span>{log.response_time || 0}ms</span>
    </div>
  ))}
</div>
      <h2 style={{ marginBottom: "15px" }}>Incidents</h2>

<div style={{ display: "grid", gap: "15px", marginBottom: "30px" }}>
  {incidents.length === 0 ? (
    <div style={monitorCardStyle}>
      <h3>No incidents 🎉</h3>
    </div>
  ) : (
    incidents.map((incident) => (
      <div key={incident.id} style={monitorCardStyle}>
        <div>
          <h3>{incident.url}</h3>
          <p style={{ color: "#94a3b8" }}>
            Started: {new Date(incident.started_at).toLocaleString()}
          </p>
        </div>

        <span
          style={{
            ...statusBadgeStyle,
            background:
              incident.status === "OPEN"
                ? "#dc2626"
                : "#16a34a",
          }}
        >
          {incident.status}
        </span>
 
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
          flexDirection: "column",
          gap: "8px",
          alignItems: "flex-end",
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
          {monitor.status}
        </span>
        <button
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
    padding: "8px 15px",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: "bold",
  }}
>
  Edit
</button>
    

        <button
        onClick={(e) => {
  e.stopPropagation();

  const confirmed = window.confirm(
    "Are you sure you want to delete this monitor?"
  );

  if (confirmed) {
    deleteMonitor(monitor.id);
  }
}}
          style={{
            background: "#dc2626",
            color: "white",
            border: "none",
            padding: "6px 10px",
            borderRadius: "8px",
            cursor: "pointer",
            fontSize: "12px",
            fontWeight: "bold",
          }}
        >
          Delete
        </button>
      </div>
    </div>
  ))}
</div>
      </div>
    
  );
}

const formStyle: React.CSSProperties = {
  display: "flex",
  gap: "10px",
  marginBottom: "30px",
};

const inputStyle: React.CSSProperties = {
  padding: "10px",
  borderRadius: "8px",
  border: "1px solid #334155",
  background: "#1e293b",
  color: "white",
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
};

const statusBadgeStyle: React.CSSProperties = {
  color: "white",
 padding: "3px 10px",
  borderRadius: "6px",
fontSize: "11px",
  fontWeight: "bold",
  textAlign: "center",
  minWidth: "35px",
  
};


export default Dashboard;