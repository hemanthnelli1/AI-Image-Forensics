import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import AuroraBackground from "./components/AuroraBackground";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

import Dashboard from "./pages/Dashboard";
import History from "./components/History";
import Report from "./components/Report";

import "./styles/app.css";

function App() {
  return (
    <>
      <AuroraBackground />

      <div className="app">
        <Navbar />

        <main className="main-container">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/history" element={<History />} />
            <Route path="/report" element={<Report />} />
          </Routes>
        </main>

        <Footer />
      </div>

      <Toaster position="top-right" />
    </>
  );
}

export default App;
