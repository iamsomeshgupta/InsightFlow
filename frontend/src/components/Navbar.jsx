import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Sun, Moon, LogOut, Database, LayoutDashboard, User } from "lucide-react";

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "dark");
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const token = localStorage.getItem("token");

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/");
  };

  // Do not render navbar on Landing, Login, Register pages unless logged in
  const isAuthPage = ["/login", "/register", "/"].includes(location.pathname);
  if (isAuthPage && !token) {
    return null;
  }

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to={token ? "/dashboard" : "/"} className="navbar-logo">
          <Database size={22} className="navbar-logo-icon" />
          <span>InsightFlow</span>
        </Link>

        {token && (
          <div className="navbar-links">
            <Link
              to="/dashboard"
              className={`navbar-link ${location.pathname === "/dashboard" ? "active" : ""}`}
            >
              <LayoutDashboard size={16} />
              <span>Dashboard</span>
            </Link>
            <Link
              to="/datasets"
              className={`navbar-link ${location.pathname.startsWith("/datasets") ? "active" : ""}`}
            >
              <Database size={16} />
              <span>My Datasets</span>
            </Link>
          </div>
        )}

        <div className="navbar-actions">
          <button className="theme-toggle-btn" onClick={toggleTheme} aria-label="Toggle Theme">
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {token ? (
            <div className="user-menu">
              <div className="user-profile">
                <User size={16} className="text-muted" />
                <span className="user-email">{user?.email || "User"}</span>
              </div>
              <button className="logout-btn" onClick={handleLogout}>
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="auth-buttons">
              <Link to="/login" className="btn btn-secondary">Login</Link>
              <Link to="/register" className="btn btn-primary">Register</Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
