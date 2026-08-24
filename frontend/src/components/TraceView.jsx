import React, { useState } from "react";
import { Terminal, Database, Code2, LineChart, ChevronDown, ChevronUp, Clock, AlertCircle, CheckCircle } from "lucide-react";

const TraceStep = ({ step, index }) => {
  const [expanded, setExpanded] = useState(false);
  const { thought, tool, args, output, status, latency } = step;

  const getToolIcon = (name) => {
    switch (name) {
      case "get_schema":
        return <Terminal size={14} />;
      case "execute_sql":
        return <Database size={14} />;
      case "run_python_pandas":
        return <Code2 size={14} />;
      case "generate_chart":
        return <LineChart size={14} />;
      default:
        return <Terminal size={14} />;
    }
  };

  const getStepTitle = () => {
    if (!tool) return "Logical Decision";
    switch (tool) {
      case "get_schema":
        return "Schema Inspection";
      case "execute_sql":
        return "SQL Analysis Query";
      case "run_python_pandas":
        return "Sandboxed Python execution";
      case "generate_chart":
        return "Chart Generation";
      default:
        return `Tool Call: ${tool}`;
    }
  };

  // Safe JSON formatting helper
  const renderOutput = () => {
    try {
      const parsed = JSON.parse(output);
      
      // If it is a SQL execution output with data
      if (parsed.success && parsed.data) {
        return (
          <div>
            <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "0.25rem" }}>
              Returned {parsed.total_rows} rows {parsed.truncated && "(first 50 shown)"}:
            </p>
            <div className="table-container" style={{ maxHeight: "200px" }}>
              <table className="table" style={{ fontSize: "0.75rem" }}>
                <thead>
                  <tr>
                    {parsed.columns?.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {parsed.data?.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {parsed.columns?.map((c) => (
                        <td key={c}>{row[c] !== null ? String(row[c]) : "None"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      }
      
      return <pre>{JSON.stringify(parsed, null, 2)}</pre>;
    } catch (e) {
      return <pre>{output}</pre>;
    }
  };

  return (
    <div className="trace-step">
      <div className={`trace-icon ${status === "success" ? "completed" : status === "failed" ? "failed" : ""}`}>
        {status === "success" ? <CheckCircle size={12} /> : status === "failed" ? <AlertCircle size={12} /> : getToolIcon(tool)}
      </div>

      <div className="trace-step-details">
        <div 
          onClick={() => setExpanded(!expanded)} 
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
        >
          <div>
            <div className="trace-step-title">{getStepTitle()}</div>
            <div className="trace-step-subtitle">{thought}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.2rem" }}>
              <Clock size={12} />
              <span>{latency ? latency.toFixed(2) : "0.00"}s</span>
            </span>
            {expanded ? <ChevronUp size={16} className="text-muted" /> : <ChevronDown size={16} className="text-muted" />}
          </div>
        </div>

        {expanded && (
          <div className="expandable-content" style={{ marginTop: "0.5rem", borderRadius: "var(--radius-sm)" }}>
            {tool && (
              <div style={{ marginBottom: "0.75rem" }}>
                <p className="form-label" style={{ fontSize: "0.7rem" }}>Command/Input Parameters</p>
                {tool === "execute_sql" && (
                  <pre style={{ backgroundColor: "#1e1e24", color: "#60a5fa" }}>{args.query}</pre>
                )}
                {tool === "run_python_pandas" && (
                  <pre style={{ backgroundColor: "#1e1e24", color: "#a7f3d0" }}>{args.code}</pre>
                )}
                {tool !== "execute_sql" && tool !== "run_python_pandas" && (
                  <pre>{JSON.stringify(args, null, 2)}</pre>
                )}
              </div>
            )}

            <div>
              <p className="form-label" style={{ fontSize: "0.7rem" }}>Execution Output Result</p>
              {renderOutput()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const TraceView = ({ trace }) => {
  if (!trace || trace.length === 0) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "300px", color: "var(--text-muted)" }}>
        No steps executed in this interaction
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <h3>Agent Observability Trace</h3>
      <p style={{ fontSize: "0.8rem", marginBottom: "1rem" }}>
        InsightFlow compiles planning, sandbox codes, DuckDB database queries, and outputs. Click steps to drill down.
      </p>
      
      <div className="trace-timeline" style={{ paddingLeft: "0.5rem" }}>
        {trace.map((step, idx) => (
          <TraceStep key={idx} index={idx} step={step} />
        ))}
      </div>
    </div>
  );
};

export default TraceView;
