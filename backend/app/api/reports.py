from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from jinja2 import Template
import uuid

from app.database.connection import get_db
from app.database.models import User, Dataset, Report
from app.api.auth import get_current_user
from app.schemas.report import ReportCreate, ReportResponse

router = APIRouter(prefix="/reports", tags=["reports"])

HTML_REPORT_TEMPLATE = """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>InsightFlow Analysis Report: {{ title }}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            color: #1f2937;
            line-height: 1.6;
            max-width: 900px;
            margin: 0 auto;
            padding: 40px 20px;
            background-color: #ffffff;
        }
        .header {
            border-bottom: 2px solid #3b82f6;
            padding-bottom: 20px;
            margin-bottom: 30px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
        }
        .header h1 {
            margin: 0;
            font-size: 2.25rem;
            color: #1e3a8a;
            font-weight: 800;
        }
        .header .meta {
            font-size: 0.875rem;
            color: #6b7280;
            text-align: right;
        }
        .section {
            margin-bottom: 40px;
        }
        .section-title {
            font-size: 1.5rem;
            color: #111827;
            border-bottom: 1px solid #e5e7eb;
            padding-bottom: 8px;
            margin-bottom: 20px;
            font-weight: 700;
        }
        .kpi-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 20px;
            margin-bottom: 30px;
        }
        .kpi-card {
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            padding: 20px;
            text-align: center;
            background-color: #f9fafb;
        }
        .kpi-label {
            font-size: 0.75rem;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #6b7280;
            font-weight: 600;
            margin-bottom: 5px;
        }
        .kpi-value {
            font-size: 1.75rem;
            font-weight: 800;
            color: #1f2937;
        }
        .insight-card {
            border-left: 4px solid #3b82f6;
            background-color: #eff6ff;
            padding: 20px;
            border-radius: 0 8px 8px 0;
            margin-bottom: 20px;
        }
        .insight-card.warning {
            border-left-color: #ef4444;
            background-color: #fef2f2;
        }
        .insight-title {
            font-weight: 700;
            margin-bottom: 5px;
            color: #1e3a8a;
        }
        .insight-card.warning .insight-title {
            color: #991b1b;
        }
        .insight-desc {
            font-size: 0.935rem;
            color: #4b5563;
        }
        .print-btn {
            background-color: #2563eb;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 6px;
            font-size: 0.875rem;
            font-weight: 600;
            cursor: pointer;
            margin-bottom: 20px;
        }
        @media print {
            .no-print {
                display: none !important;
            }
            body {
                padding: 0;
                margin: 0;
            }
        }
    </style>
</head>
<body>
    <div class="no-print" style="text-align: right;">
        <button class="print-btn" onclick="window.print()">Print or Save as PDF</button>
    </div>

    <div class="header">
        <div>
            <h1>{{ title }}</h1>
            <p style="margin: 5px 0 0 0; color: #4b5563;">Dataset: {{ filename }}</p>
        </div>
        <div class="meta">
            <p>Generated: {{ date }}</p>
            <p>InsightFlow AI Analyst</p>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Dataset Characteristics Overview</div>
        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Total Rows</div>
                <div class="kpi-value">{{ row_count }}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Columns Count</div>
                <div class="kpi-value">{{ col_count }}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Duplicate Rows</div>
                <div class="kpi-value">{{ duplicate_count }}</div>
            </div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">Selected Analytical Insights & Findings</div>
        {% if selected_insights %}
            {% for item in selected_insights %}
                <div class="insight-card {% if item.type == 'warning' or item.severity == 'high' %}warning{% endif %}">
                    <div class="insight-title">{{ item.title or "Grounded Insight" }}</div>
                    <div class="insight-desc">
                        {{ item.description or item.reason }}
                    </div>
                </div>
            {% endfor %}
        {% else %}
            <p style="color: #6b7280; font-style: italic;">No specific insights selected for compilation.</p>
        {% endif %}
    </div>

    <footer style="margin-top: 60px; border-top: 1px solid #e5e7eb; padding-top: 20px; text-align: center; font-size: 0.75rem; color: #9ca3af;">
        Report compiled by InsightFlow Data Agent. All findings are verified by engine calculations.
    </footer>
</body>
</html>
"""

@router.post("/generate", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
def generate_report(
    data: ReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Compiles selected insights into an HTML printable format and saves it."""
    # Verify dataset ownership
    dataset = db.query(Dataset).filter(Dataset.id == data.dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
        
    # Render Template
    try:
        t = Template(HTML_REPORT_TEMPLATE)
        html_rendered = t.render(
            title=data.title,
            filename=dataset.filename,
            date=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            row_count=f"{dataset.row_count:,}",
            col_count=dataset.col_count,
            duplicate_count=dataset.profile_data.get("duplicate_rows", 0) if dataset.profile_data else 0,
            selected_insights=data.selected_insights
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to compile HTML template: {str(e)}"
        )
        
    report = Report(
        user_id=current_user.id,
        dataset_id=data.dataset_id,
        title=data.title,
        selected_insights=data.selected_insights,
        html_content=html_rendered
    )
    
    db.add(report)
    db.commit()
    db.refresh(report)
    return report

@router.get("", response_model=List[ReportResponse])
def get_reports(
    dataset_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves all compiled reports for a dataset."""
    return db.query(Report).filter(Report.dataset_id == dataset_id, Report.user_id == current_user.id).order_by(Report.created_at.desc()).all()

@router.get("/{id}", response_model=ReportResponse)
def get_report(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves a single compiled report."""
    report = db.query(Report).filter(Report.id == id, Report.user_id == current_user.id).first()
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Report not found"
        )
    return report
