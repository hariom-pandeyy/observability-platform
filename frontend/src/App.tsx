import { Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import MonitorDetails from "./pages/MonitorDetails";
import PublicStatus from "./pages/PublicStatus";
import ResetPassword from "./pages/ResetPassword";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/monitor/:id" element={<MonitorDetails />} />
      <Route path="/status" element={<PublicStatus />} />
      <Route path="/reset-password" element={<ResetPassword />} />
    </Routes>
    
  );
}

export default App;