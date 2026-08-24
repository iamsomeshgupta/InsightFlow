import React from "react";
import { Link, Navigate } from "react-router-dom";
import { Database, Play, BarChart3, ShieldAlert, Cpu } from "lucide-react";

const Landing = () => {
  const token = localStorage.getItem("token");

  // Redirect to dashboard if logged in
  if (token) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="container" style={{ maxWidth: "1200px" }}>
      <header className="hero-section">
        <h1 className="hero-title">
          <span>InsightFlow</span>: AI-Powered Data Analyst Agent
        </h1>
        <p className="hero-subtitle">
          An advanced data engineering tool that profiles CSV files, runs sandboxed python operations, and generates DuckDB SQL queries to extract deep analytics and interactive charts.
        </p>
        <div className="hero-cta">
          <Link to="/login" className="btn btn-accent" style={{ padding: "0.75rem 1.5rem" }}>
            <Play size={16} />
            <span>Get Started</span>
          </Link>
          <Link to="/register" className="btn btn-secondary" style={{ padding: "0.75rem 1.5rem" }}>
            <span>Create Account</span>
          </Link>
        </div>
      </header>

      <section style={{ margin: "4rem 0" }}>
        <h2 style={{ textAlign: "center", marginBottom: "2rem" }}>Why Agentic Workflows?</h2>
        <div className="grid-cols-3">
          <div className="card">
            <div style={{ color: "var(--accent)", marginBottom: "1rem" }}>
              <Cpu size={36} />
            </div>
            <h3 className="card-title">Dynamic ReAct Planning</h3>
            <p>
              Unlike standard LLM wrappers, InsightFlow generates a structured analysis plan, invokes local sandbox tools, inspects outputs, and refines queries iteratively.
            </p>
          </div>

          <div className="card">
            <div style={{ color: "var(--success)", marginBottom: "1rem" }}>
              <Database size={36} />
            </div>
            <h3 className="card-title">DuckDB SQL Engine</h3>
            <p>
              The agent translates natural language queries into read-only SQL, runs them over an in-memory DuckDB database, and feeds execution errors back for self-correction.
            </p>
          </div>

          <div className="card">
            <div style={{ color: "var(--warning)", marginBottom: "1rem" }}>
              <BarChart3 size={36} />
            </div>
            <h3 className="card-title">Interactive Visualizations</h3>
            <p>
              The agent automatically detects where a visualization is helpful and structures JSON configurations returned directly to the client's Chart.js renderer.
            </p>
          </div>
        </div>
      </section>

      <section className="card" style={{ margin: "4rem 0", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        <h3>Full Observability & Security Sandboxing</h3>
        <div className="grid-cols-2" style={{ gap: "2rem" }}>
          <div>
            <h4 style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <ShieldAlert size={18} className="text-muted" />
              <span>Strict Security Sandbox</span>
            </h4>
            <p>
              The Python tool executes code in a highly restricted sandbox, completely blocking system imports (`os`, `sys`, `subprocess`) and disabling unsafe builtins (`open`, `eval`). The SQL tool blocks modify queries (`DROP`, `DELETE`, `UPDATE`) to ensure full data isolation.
            </p>
          </div>
          <div>
            <h4 style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
              <Cpu size={18} className="text-muted" />
              <span>Observable Execution Traces</span>
            </h4>
            <p>
              Every decision, planned step, raw SQL statement, sandboxed python code block, execution latency, and error output is saved. Inspect the agent's exact logical timeline in real-time.
            </p>
          </div>
        </div>
      </section>

      <footer style={{ textAlign: "center", padding: "2rem 0", borderTop: "1px solid var(--border)", marginTop: "4rem" }}>
        <p style={{ fontSize: "0.875rem" }}>InsightFlow – Built with FastAPI, React, DuckDB, and Gemini.</p>
      </footer>
    </div>
  );
};

export default Landing;
