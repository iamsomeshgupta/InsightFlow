import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { datasetsAPI, reportsAPI, API_BASE_URL } from "../services/api";
import axios from "axios";
import { 
  ArrowLeft, FileText, Plus, HelpCircle, 
  CheckCircle, AlertCircle, Eye, Printer 
} from "lucide-react";

const ReportsPage = () => {
  const { id: datasetId } = useParams();
  
  const [dataset, setDataset] = useState(null);
  const [reports, setReports] = useState([]);
  const [insights, setInsights] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  
  const [selectedItems, setSelectedItems] = useState([]); // indices / objects of selected insights
  const [reportTitle, setReportTitle] = useState("AI Data Analysis Summary Report");
  const [loading, setLoading] = useState(true);
  const [compiling, setCompiling] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [viewingReport, setViewingReport] = useState(null);

  const token = localStorage.getItem("token");

  const fetchData = async () => {
    try {
      const dsRes = await datasetsAPI.getOne(datasetId);
      setDataset(dsRes.data);
      
      const repRes = await reportsAPI.getAll(datasetId);
      setReports(repRes.data);
      
      // Load automated insights to build checklist
      const insRes = await axios.get(`${API_BASE_URL}/analysis/${datasetId}/insights`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setInsights(insRes.data.insights);
      setAnomalies(insRes.data.anomalies);
      
      // Select all by default
      const combined = [
        ...insRes.data.insights.map((ins, idx) => ({ ...ins, key: `ins-${idx}`, category: "Insight" })),
        ...insRes.data.anomalies.map((anom, idx) => ({ ...anom, key: `anom-${idx}`, category: "Anomaly", title: `Outlier in '${anom.column}'`, description: anom.reason }))
      ];
      setSelectedItems(combined);
    } catch (err) {
      setError("Failed to load reports configuration.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [datasetId]);

  const toggleItemSelection = (item) => {
    if (selectedItems.some((i) => i.key === item.key)) {
      setSelectedItems((prev) => prev.filter((i) => i.key !== item.key));
    } else {
      setSelectedItems((prev) => [...prev, item]);
    }
  };

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    if (!reportTitle.trim()) return;

    setCompiling(true);
    setError("");
    setSuccess("");

    try {
      const response = await reportsAPI.generate(
        datasetId, 
        reportTitle.trim(), 
        selectedItems
      );
      setSuccess("Report compiled successfully!");
      setReportTitle("AI Data Analysis Summary Report");
      
      // Refresh reports list
      const repRes = await reportsAPI.getAll(datasetId);
      setReports(repRes.data);
      
      // Open the new report in a new tab/iframe
      setViewingReport(response.data);
    } catch (err) {
      setError("Failed to compile report.");
    } finally {
      setCompiling(false);
    }
  };

  const openReportPrintWindow = (report) => {
    const printWindow = window.open("", "_blank");
    printWindow.document.write(report.html_content);
    printWindow.document.close();
  };

  if (loading) {
    return (
      <div style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="spinner"></div>
      </div>
    );
  }

  const combinedChecklist = [
    ...insights.map((ins, idx) => ({ ...ins, key: `ins-${idx}`, category: "Insight" })),
    ...anomalies.map((anom, idx) => ({ ...anom, key: `anom-${idx}`, category: "Anomaly", title: `Outlier in '${anom.column}'`, description: anom.reason }))
  ];

  return (
    <div className="container">
      <Link to={`/datasets/${datasetId}`} className="btn btn-secondary" style={{ marginBottom: "1.5rem" }}>
        <ArrowLeft size={16} />
        <span>Back to Dataset Details</span>
      </Link>

      <div style={{ marginBottom: "2rem" }}>
        <h2>Report Builder Workspace</h2>
        <p>Compile analytical findings, outlier warnings, and statistical insights into a clean printable report layout.</p>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      <div className="grid-cols-2" style={{ gap: "2rem", alignItems: "flex-start" }}>
        {/* Left Side: Create Report form */}
        <div className="card">
          <h3>Compile New Report</h3>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "1.5rem" }}>
            Select which findings to include in this document copy.
          </p>

          <form onSubmit={handleGenerateReport}>
            <div className="form-group">
              <label className="form-label">Report Title</label>
              <input
                type="text"
                className="form-input"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ marginBottom: "0.75rem" }}>Include Highlights Checklist</label>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", maxHeight: "350px", overflowY: "auto", border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: "1rem", backgroundColor: "var(--background)" }}>
                {combinedChecklist.map((item) => {
                  const isChecked = selectedItems.some((i) => i.key === item.key);
                  return (
                    <div 
                      key={item.key} 
                      style={{ 
                        display: "flex", 
                        alignItems: "flex-start", 
                        gap: "0.5rem", 
                        cursor: "pointer", 
                        fontSize: "0.85rem",
                        padding: "0.25rem 0"
                      }}
                      onClick={() => toggleItemSelection(item)}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}} // handled by click
                        style={{ marginTop: "4px", cursor: "pointer" }}
                      />
                      <div>
                        <div style={{ fontWeight: 600, color: "var(--text)" }}>
                          <span style={{ fontSize: "0.7rem", color: item.category === "Anomaly" ? "var(--error)" : "var(--accent)", marginRight: "6px", fontWeight: "bold" }}>
                            [{item.category.toUpperCase()}]
                          </span>
                          {item.title}
                        </div>
                        <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "2px", lineHeight: 1.3 }}>
                          {item.description || item.reason}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="btn btn-accent" style={{ width: "100%" }} disabled={compiling || selectedItems.length === 0}>
              {compiling ? "Compiling PDF Template..." : "Compile & Generate Report"}
            </button>
          </form>
        </div>

        {/* Right Side: Reports Archive list */}
        <div>
          <h3 style={{ marginBottom: "1rem" }}>Compiled Reports Archive</h3>
          {reports.length === 0 ? (
            <div className="card" style={{ padding: "3rem 1.5rem", textAlign: "center", color: "var(--text-muted)" }}>
              No reports generated yet. Use the compiler panel to draft one.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {reports.map((report) => (
                <div key={report.id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
                  <div>
                    <h4 style={{ margin: 0 }}>{report.title}</h4>
                    <p style={{ fontSize: "0.75rem", marginTop: "0.25rem" }}>
                      Compiled: {new Date(report.created_at).toLocaleString()} • {report.selected_insights?.length || 0} items
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setViewingReport(report)}>
                      <Eye size={12} />
                      <span>View</span>
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => openReportPrintWindow(report)}>
                      <Printer size={12} />
                      <span>Print</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Viewing details overlay modal */}
      {viewingReport && (
        <div 
          style={{ 
            position: "fixed", 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            backgroundColor: "rgba(9, 9, 11, 0.75)", 
            backdropFilter: "blur(4px)",
            display: "flex", 
            alignItems: "center", 
            justifyContent: "center", 
            zIndex: 100,
            padding: "2rem"
          }}
          onClick={() => setViewingReport(null)}
        >
          <div 
            className="card" 
            style={{ 
              width: "100%", 
              maxWidth: "800px", 
              height: "85vh", 
              display: "flex", 
              flexDirection: "column", 
              overflow: "hidden",
              padding: 0
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "1rem 1.5rem", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", backgroundColor: "var(--surface)" }}>
              <h3 style={{ margin: 0 }}>Report Viewer: {viewingReport.title}</h3>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button className="btn btn-primary btn-sm" onClick={() => openReportPrintWindow(viewingReport)}>
                  <Printer size={12} />
                  <span>Print View</span>
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setViewingReport(null)}>
                  Close
                </button>
              </div>
            </div>
            <iframe 
              srcDoc={viewingReport.html_content} 
              style={{ width: "100%", height: "100%", border: "none", backgroundColor: "white" }} 
              title="Report Preview"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
