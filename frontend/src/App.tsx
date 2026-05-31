import { Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import MonitorDetails from "./pages/MonitorDetails";
import PublicStatus from "./pages/PublicStatus";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/monitor/:id" element={<MonitorDetails />} />
      <Route path="/status" element={<PublicStatus />} />
    </Routes>
    
  );
}

export default App;