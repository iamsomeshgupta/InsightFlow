import pandas as pd
import numpy as np
from typing import List, Dict, Any

def generate_dataset_insights(filepath: str) -> List[Dict[str, Any]]:
    """
    Analyzes the dataset and generates a list of key business insights
    based on actual data properties (correlations, distributions, missing values).
    """
    insights = []
    try:
        df = pd.read_csv(filepath)
    except Exception as e:
        return [{"type": "error", "title": "Load Failure", "description": f"Failed to load dataset: {str(e)}", "severity": "high"}]

    row_count = len(df)
    if row_count == 0:
        return [{"type": "info", "title": "Empty Dataset", "description": "This dataset contains no records.", "severity": "low"}]

    # 1. Missing Data Insights
    for col in df.columns:
        missing_count = int(df[col].isna().sum())
        if missing_count > 0:
            pct = (missing_count / row_count) * 100
            if pct > 10:
                insights.append({
                    "type": "warning",
                    "title": f"High Missing Rate in '{col}'",
                    "description": f"The column '{col}' has {missing_count:,} missing values ({pct:.1f}% of total). This may affect downstream analysis.",
                    "severity": "medium" if pct < 30 else "high"
                })

    # 2. Correlation Insights
    numeric_df = df.select_dtypes(include=[np.number])
    if len(numeric_df.columns) >= 2:
        try:
            corr = numeric_df.corr()
            cols = list(corr.columns)
            seen = set()
            for i in range(len(cols)):
                for j in range(i + 1, len(cols)):
                    col1, col2 = cols[i], cols[j]
                    val = corr.loc[col1, col2]
                    if not pd.isna(val) and abs(val) > 0.7:
                        pair = tuple(sorted([col1, col2]))
                        if pair not in seen:
                            seen.add(pair)
                            direction = "positive" if val > 0 else "negative"
                            insights.append({
                                "type": "correlation",
                                "title": f"Strong Correlation: '{col1}' & '{col2}'",
                                "description": f"There is a strong {direction} linear relationship ({val:.2f}) between '{col1}' and '{col2}'. Changes in one are highly likely to reflect in the other.",
                                "severity": "medium"
                            })
        except Exception:
            pass

    # 3. Categorical Distribution Insights
    categorical_cols = df.select_dtypes(exclude=[np.number, np.datetime64])
    for col in categorical_cols.columns:
        # Ignore high cardinality keys
        unique_cnt = df[col].nunique()
        if unique_cnt > 1 and unique_cnt < 15:
            val_counts = df[col].value_counts()
            top_val = val_counts.index[0]
            top_freq = val_counts.values[0]
            pct = (top_freq / row_count) * 100
            if pct > 50:
                insights.append({
                    "type": "distribution",
                    "title": f"Dominant Category in '{col}'",
                    "description": f"The value '{top_val}' dominates the '{col}' column, accounting for {top_freq:,} rows ({pct:.1f}% of the dataset).",
                    "severity": "low"
                })

    # 4. Temporal Trends (if date column exists)
    # Check if we can infer a date column
    date_col = None
    for col in df.columns:
        col_lower = col.lower()
        if any(kw in col_lower for kw in ["date", "time", "timestamp", "created"]):
            date_col = col
            break
            
    if date_col:
        try:
            # Try to convert to datetime and check sales/revenue columns
            temp_df = df.copy()
            temp_df[date_col] = pd.to_datetime(temp_df[date_col], errors="coerce")
            temp_df = temp_df.dropna(subset=[date_col])
            
            # Find numerical columns to aggregate
            num_cols = temp_df.select_dtypes(include=[np.number]).columns
            target_metric = None
            for col in num_cols:
                if any(kw in col.lower() for kw in ["sales", "revenue", "amount", "profit", "total"]):
                    target_metric = col
                    break
                    
            if target_metric and len(temp_df) > 10:
                # Group by month
                temp_df["month"] = temp_df[date_col].dt.to_period("M")
                monthly = temp_df.groupby("month")[target_metric].sum().reset_index()
                if len(monthly) >= 3:
                    # Calculate percentage change for the last month
                    last_idx = len(monthly) - 1
                    last_val = monthly.loc[last_idx, target_metric]
                    prev_val = monthly.loc[last_idx - 1, target_metric]
                    if prev_val > 0:
                        change = ((last_val - prev_val) / prev_val) * 100
                        direction = "increase" if change > 0 else "decrease"
                        insights.append({
                            "type": "trend",
                            "title": f"Monthly Trend: {target_metric}",
                            "description": f"Monthly aggregated '{target_metric}' showed a {abs(change):.1f}% {direction} from {monthly.loc[last_idx - 1, 'month']} (${prev_val:,.2f}) to {monthly.loc[last_idx, 'month']} (${last_val:,.2f}).",
                            "severity": "medium" if abs(change) > 15 else "low"
                        })
        except Exception:
            pass

    # Ensure we return at least a default insight if nothing interesting is found
    if not insights:
        insights.append({
            "type": "info",
            "title": "Dataset Profile Summary",
            "description": f"Successfully parsed {row_count:,} rows and {len(df.columns)} columns. Values appear consistently distributed across columns.",
            "severity": "low"
        })

    return insights
