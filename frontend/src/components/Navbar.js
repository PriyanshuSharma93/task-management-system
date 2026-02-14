import { Link, useNavigate } from "react-router-dom";
import { initTheme, toggleTheme } from "../utils/theme";
import { useEffect, useState } from "react";

function Navbar() {
  const navigate = useNavigate();
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    const t = initTheme();
    setTheme(t);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const handleToggleTheme = () => {
    const next = toggleTheme();
    setTheme(next);
  };

  return (
    <div className="navbar">
      <div className="navInner">
        <h3 style={{ margin: 0 }}>Task Manager</h3>

        <div className="navLinks">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/history">History</Link>

          <button onClick={handleToggleTheme} title="Toggle theme">
            {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>

          <button onClick={handleLogout}>Logout</button>
        </div>
      </div>
    </div>
  );
}

export default Navbar;
