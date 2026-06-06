import { Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import MonitorDetails from "./pages/MonitorDetails";
import PublicStatus from "./pages/PublicStatus";
import ResetPassword from "./pages/ResetPassword";
import ForgotPassword from "./pages/ForgotPassword";
import LandingPage from "./pages/LandingPage";
import Profile from "./pages/Profile";


function App() {
  return (
    <Routes>
       <Route path="/" element={<LandingPage />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/monitor/:id" element={<MonitorDetails />} />
      <Route path="/status" element={<PublicStatus />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
  path="/forgot-password"
  element={<ForgotPassword />}
/>
    </Routes>
    
  );
}

export default App;