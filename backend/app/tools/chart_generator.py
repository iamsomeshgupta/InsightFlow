import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional

def generate_chart_config(
    filepath: str,
    chart_type: str,  # 'bar', 'line', 'scatter', 'pie', 'histogram', 'box'
    title: str,
    x_axis: str,
    y_axis: List[str],
    group_by: Optional[str] = None,
    max_categories: int = 20
) -> Dict[str, Any]:
    """
    Reads the CSV and creates a structured JSON payload for frontend Chart.js rendering.
    Performs auto-aggregation if there are too many rows.
    """
    try:
        df = pd.read_csv(filepath)
    except Exception as e:
        return {"success": False, "error": f"Failed to load dataset: {str(e)}"}
        
    # Validate columns exist
    cols_to_check = [x_axis] + y_axis
    if group_by:
        cols_to_check.append(group_by)
        
    missing_cols = [c for c in cols_to_check if c not in df.columns]
    if missing_cols:
        return {
            "success": False,
            "error": f"Columns not found in dataset: {', '.join(missing_cols)}"
        }
        
    # Drop rows where critical values are null
    df_clean = df[cols_to_check].dropna()
    
    # Auto-aggregation: if dataframe has many rows and the x_axis has low-to-medium cardinality,
    # group by the x_axis (and group_by if applicable) and take mean/sum.
    row_count = len(df_clean)
    unique_x = df_clean[x_axis].nunique()
    
    # We aggregate if row count is large (> 30) and unique x values are small-medium (e.g. <= 30)
    # and it is not a scatter plot (scatter needs individual points)
    should_aggregate = row_count > 30 and unique_x <= 30 and chart_type not in ["scatter", "histogram", "box"]
    
    if should_aggregate:
        # Auto group and sum/mean numeric values
        try:
            group_keys = [x_axis]
            if group_by:
                group_keys.append(group_by)
            
            # Group by and aggregate numeric columns
            df_agg = df_clean.groupby(group_keys)[y_axis].sum().reset_index()
            df_clean = df_agg
        except Exception:
            pass  # Fall back to raw if aggregation fails
            
    # Cap categories/records for visualization sanity
    if chart_type in ["bar", "pie"] and len(df_clean) > max_categories:
        # Take top categories based on first y-axis column
        sort_col = y_axis[0]
        df_clean = df_clean.sort_values(by=sort_col, ascending=False).head(max_categories)
    elif len(df_clean) > 100 and chart_type != "scatter":
        # Slicing fallback for line/area chart limits
        df_clean = df_clean.head(100)
    elif len(df_clean) > 300 and chart_type == "scatter":
        # Scatter caps at 300 points for performance
        df_clean = df_clean.head(300)
        
    # Replace NaNs for JSON encoding
    df_clean = df_clean.replace({np.nan: None, np.inf: None, -np.inf: None})
    records = df_clean.to_dict(orient="records")
    
    # For histogram or box plots, format data in a simplified structure
    return {
        "success": True,
        "config": {
            "type": chart_type,
            "title": title,
            "xAxis": x_axis,
            "yAxis": y_axis,
            "groupBy": group_by,
            "data": records
        }
    }
