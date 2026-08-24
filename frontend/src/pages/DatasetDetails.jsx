import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import api, { datasetsAPI } from "../services/api";
import InsightDashboard from "../components/InsightDashboard";
import { 
  ArrowLeft, FileSpreadsheet, Eye, BarChart3, 
  HelpCircle, AlertTriangle, Play, ChevronLeft, ChevronRight 
} from "lucide-react";

const DatasetDetails = () => {
  const { id } = useParams();
  const [dataset, setDataset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("schema");

  // Insights dashboard states
  const [insights, setInsights] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(false);

  // Explorer states
  const [previewData, setPreviewData] = useState([]);
  const [columns, setColumns] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [totalRecords, setTotalRecords] = useState(0);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [sortDesc, setSortDesc] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  const fetchDatasetDetails = async () => {
    try {
      const response = await datasetsAPI.getOne(id);
      setDataset(response.data);
    } catch (err) {
      setError("Failed to load dataset profile.");
    } finally {
      setLoading(false);
    }
  };

  const fetchPreviewData = async () => {
    setPreviewLoading(true);
    try {
      const response = await datasetsAPI.getPreview(id, {
        page,
        limit,
        search: search || undefined,
        sort_by: sortBy || undefined,
        sort_desc: sortDesc,
      });
      setPreviewData(response.data.data);
      setColumns(response.data.columns);
      setTotalRecords(response.data.total_records);
    } catch (err) {
      console.error("Failed to load preview:", err);
    } finally {
      setPreviewLoading(false);
    }
  };

  const fetchInsights = async () => {
    setInsightsLoading(true);
    try {
      const response = await api.get(`/analysis/${id}/insights`);
      setInsights(response.data.insights);
      setAnomalies(response.data.anomalies);
    } catch (err) {
      console.error("Failed to load insights:", err);
    } finally {
      setInsightsLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasetDetails();
  }, [id]);

  useEffect(() => {
    if (activeTab === "explorer") {
      fetchPreviewData();
    } else if (activeTab === "insights") {
      fetchInsights();
    }
  }, [activeTab, page, limit, sortBy, sortDesc]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchPreviewData();
  };

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortDesc(!sortDesc);
    } else {
      setSortBy(col);
      setSortDesc(false);
    }
    setPage(1);
  };

  if (loading) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="spinner" style={{ width: "2.5rem", height: "2.5rem" }}></div>
      </div>
    );
  }

  if (error || !dataset) {
    return (
      <div className="container text-muted" style={{ textAlign: "center", padding: "4rem 0" }}>
        <AlertTriangle size={48} className="text-destructive" style={{ marginBottom: "1rem" }} />
        <h3>Profile Error</h3>
        <p>{error || "Dataset not found."}</p>
        <Link to="/datasets" className="btn btn-secondary" style={{ marginTop: "1rem" }}>Back to Datasets</Link>
      </div>
    );
  }

  const { row_count, col_count, schema_metadata, summary_stats, profile_data } = dataset;
  const totalPages = Math.ceil(totalRecords / limit) || 1;

  return (
    <div className="container">
      <Link to="/datasets" className="btn btn-secondary" style={{ marginBottom: "1.5rem" }}>
        <ArrowLeft size={16} />
        <span>Back to Datasets</span>
      </Link>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginBottom: "2rem" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <FileSpreadsheet className="text-muted" size={24} />
            <h2 style={{ margin: 0 }}>{dataset.filename}</h2>
          </div>
          <p style={{ fontSize: "0.875rem", marginTop: "0.25rem" }}>
            Profile generated on {new Date(dataset.created_at).toLocaleString()}
          </p>
        </div>
        <Link to={`/datasets/${id}/chat`} className="btn btn-accent">
          <Play size={16} />
          <span>Analyze with AI</span>
        </Link>
      </div>

      {/* KPI Cards Row */}
      <div className="grid-cols-4" style={{ marginBottom: "2.5rem" }}>
        <div className="card kpi-card">
          <div>
            <div className="form-label">Total Rows</div>
            <div className="kpi-val">{row_count.toLocaleString()}</div>
          </div>
        </div>
        <div className="card kpi-card">
          <div>
            <div className="form-label">Columns count</div>
            <div className="kpi-val">{col_count}</div>
          </div>
        </div>
        <div className="card kpi-card">
          <div>
            <div className="form-label">Duplicate Rows</div>
            <div className="kpi-val" style={{ color: profile_data?.duplicate_rows > 0 ? "var(--warning)" : "inherit" }}>
              {profile_data?.duplicate_rows || 0}
            </div>
          </div>
        </div>
        <div className="card kpi-card">
          <div>
            <div className="form-label">Date Fields</div>
            <div className="kpi-val">{profile_data?.potential_dates?.length || 0}</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="visual-tabs" style={{ marginBottom: "1.5rem" }}>
        <button 
          className={`visual-tab btn ${activeTab === "schema" ? "active" : ""}`}
          onClick={() => setActiveTab("schema")}
          style={{ background: "none", border: "none" }}
        >
          Schema & Columns
        </button>
        <button 
          className={`visual-tab btn ${activeTab === "stats" ? "active" : ""}`}
          onClick={() => setActiveTab("stats")}
          style={{ background: "none", border: "none" }}
        >
          Descriptive Statistics
        </button>
        <button 
          className={`visual-tab btn ${activeTab === "explorer" ? "active" : ""}`}
          onClick={() => setActiveTab("explorer")}
          style={{ background: "none", border: "none" }}
        >
          Data Explorer
        </button>
        <button 
          className={`visual-tab btn ${activeTab === "insights" ? "active" : ""}`}
          onClick={() => setActiveTab("insights")}
          style={{ background: "none", border: "none" }}
        >
          AI Insights & Anomalies
        </button>
      </div>

      <div className="card" style={{ padding: "1.5rem" }}>
        {activeTab === "schema" && (
          <div>
            <h3 style={{ marginBottom: "1rem" }}>Column Schema Definitions</h3>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Column Name</th>
                    <th>Interred Type</th>
                    <th>Pandas Type</th>
                    <th>Missing Count</th>
                    <th>Missing %</th>
                    <th>Unique Values</th>
                  </tr>
                </thead>
                <tbody>
                  {schema_metadata?.map((col) => (
                    <tr key={col.name}>
                      <td style={{ fontWeight: 600 }}>{col.name}</td>
                      <td>
                        <span 
                          style={{
                            display: "inline-block",
                            padding: "0.2rem 0.5rem",
                            borderRadius: "4px",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            backgroundColor: col.type === "Numeric" || col.type === "Integer" || col.type === "Float" ? "var(--success-light)" : "var(--accent-light)",
                            color: col.type === "Numeric" || col.type === "Integer" || col.type === "Float" ? "var(--success)" : "var(--accent)"
                          }}
                        >
                          {col.type}
                        </span>
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}>{col.pandas_type}</td>
                      <td style={{ color: col.missing_count > 0 ? "var(--error)" : "inherit" }}>
                        {col.missing_count.toLocaleString()}
                      </td>
                      <td style={{ color: col.missing_percentage > 0 ? "var(--error)" : "inherit" }}>
                        {col.missing_percentage.toFixed(2)}%
                      </td>
                      <td>{col.unique_count.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "stats" && (
          <div>
            <h3 style={{ marginBottom: "1rem" }}>Summary Statistics</h3>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Column</th>
                    <th>Stat Type</th>
                    <th>Details / Values</th>
                  </tr>
                </thead>
                <tbody>
                  {schema_metadata?.map((col) => {
                    const stats = summary_stats?.[col.name];
                    if (!stats) return null;
                    const isNumeric = col.type === "Numeric" || col.type === "Integer" || col.type === "Float";

                    return (
                      <tr key={col.name}>
                        <td style={{ fontWeight: 600, width: "200px" }}>{col.name}</td>
                        <td style={{ width: "120px" }}>
                          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "bold" }}>
                            {isNumeric ? "NUMERICAL" : "CATEGORICAL"}
                          </span>
                        </td>
                        <td>
                          {isNumeric ? (
                            <div className="grid-cols-4" style={{ gap: "0.5rem", fontSize: "0.8rem" }}>
                              <div><strong>Mean:</strong> {stats.mean !== null ? stats.mean.toFixed(2) : "N/A"}</div>
                              <div><strong>Std:</strong> {stats.std !== null ? stats.std.toFixed(2) : "N/A"}</div>
                              <div><strong>Min:</strong> {stats.min !== null ? stats.min.toLocaleString() : "N/A"}</div>
                              <div><strong>Max:</strong> {stats.max !== null ? stats.max.toLocaleString() : "N/A"}</div>
                              <div><strong>25%:</strong> {stats["25%"] !== null ? stats["25%"].toLocaleString() : "N/A"}</div>
                              <div><strong>50% (Med):</strong> {stats["50%"] !== null ? stats["50%"].toLocaleString() : "N/A"}</div>
                              <div><strong>75%:</strong> {stats["75%"] !== null ? stats["75%"].toLocaleString() : "N/A"}</div>
                              <div><strong>Count:</strong> {stats.count.toLocaleString()}</div>
                            </div>
                          ) : (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                              {stats.top_values?.map((top, idx) => (
                                <span 
                                  key={idx} 
                                  style={{
                                    backgroundColor: "var(--surface-hover)",
                                    border: "1px solid var(--border)",
                                    borderRadius: "4px",
                                    padding: "0.15rem 0.4rem",
                                    fontSize: "0.75rem"
                                  }}
                                >
                                  <strong>{top.value}</strong>: {top.frequency.toLocaleString()}
                                </span>
                              ))}
                              {(!stats.top_values || stats.top_values.length === 0) && "No values"}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "explorer" && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap", marginBottom: "1rem" }}>
              <h3>Dataset Explorer</h3>
              <form onSubmit={handleSearchSubmit} style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search rows..."
                  style={{ width: "240px", padding: "0.4rem 0.75rem" }}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" style={{ padding: "0.4rem 1rem" }}>Search</button>
              </form>
            </div>

            {previewLoading ? (
              <div style={{ padding: "4rem 0", display: "flex", justifyContent: "center" }}>
                <div className="spinner"></div>
              </div>
            ) : previewData.length === 0 ? (
              <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)" }}>
                No matching records found.
              </div>
            ) : (
              <div>
                <div className="table-container" style={{ maxHeight: "500px" }}>
                  <table className="table" style={{ position: "relative" }}>
                    <thead style={{ position: "sticky", top: 0, zIndex: 10 }}>
                      <tr>
                        {columns.map((col) => (
                          <th 
                            key={col} 
                            onClick={() => handleSort(col)} 
                            style={{ cursor: "pointer", userSelect: "none" }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                              <span>{col}</span>
                              {sortBy === col && (sortDesc ? " ▾" : " ▴")}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.map((row, idx) => (
                        <tr key={idx}>
                          {columns.map((col) => (
                            <td key={col} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "200px" }}>
                              {row[col] !== null ? String(row[col]) : <span className="text-muted">None</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination footer */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem" }}>
                  <span style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
                    Showing {(page - 1) * limit + 1} - {Math.min(page * limit, totalRecords)} of {totalRecords.toLocaleString()} rows
                  </span>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button 
                      className="btn btn-secondary btn-sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <span style={{ display: "flex", alignItems: "center", padding: "0 0.5rem", fontSize: "0.875rem" }}>
                      Page {page} of {totalPages}
                    </span>
                    <button 
                      className="btn btn-secondary btn-sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        {activeTab === "insights" && (
          insightsLoading ? (
            <div style={{ padding: "4rem 0", display: "flex", justifyContent: "center" }}>
              <div className="spinner"></div>
            </div>
          ) : (
            <InsightDashboard insights={insights} anomalies={anomalies} />
          )
        )}
      </div>
    </div>
  );
};

export default DatasetDetails;
