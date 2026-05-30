import { Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import MonitorDetails from "./pages/MonitorDetails";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/monitor/:id" element={<MonitorDetails />} />
    </Routes>
  );
}

export default App;