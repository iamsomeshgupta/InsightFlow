import pandas as pd
import numpy as np
import os
from typing import Dict, Any, List

def analyze_csv_metadata(filepath: str) -> Dict[str, Any]:
    """
    Parses a CSV file and extracts schema, data types, missing value counts,
    descriptive statistics, duplicate counts, and candidate ID/Date fields.
    """
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"File not found at path: {filepath}")
    
    # Read first chunk or entire file depending on size to verify CSV format
    try:
        # Load the dataframe
        df = pd.read_csv(filepath)
    except Exception as e:
        raise ValueError(f"Could not parse CSV file. Error: {str(e)}")
    
    row_count = int(len(df))
    col_count = int(len(df.columns))
    
    # Calculate duplicate rows
    duplicate_rows = int(df.duplicated().sum())
    
    columns_info: List[Dict[str, Any]] = []
    summary_stats: Dict[str, Any] = {}
    
    for col_name in df.columns:
        col_data = df[col_name]
        
        # Missing values
        missing_count = int(col_data.isna().sum())
        missing_pct = float((missing_count / row_count) * 100) if row_count > 0 else 0.0
        
        # Unique values
        unique_count = int(col_data.nunique(dropna=True))
        
        # Detect inferred type
        inferred_type = detect_column_type(col_data)
        
        columns_info.append({
            "name": str(col_name),
            "type": inferred_type,
            "pandas_type": str(col_data.dtype),
            "missing_count": missing_count,
            "missing_percentage": missing_pct,
            "unique_count": unique_count,
        })
        
        # Build descriptive statistics
        if inferred_type in ["Numeric", "Integer", "Float"]:
            desc = col_data.describe()
            summary_stats[col_name] = {
                "count": int(desc.get("count", 0)),
                "mean": float(desc.get("mean", 0.0)) if not pd.isna(desc.get("mean")) else None,
                "std": float(desc.get("std", 0.0)) if not pd.isna(desc.get("std")) else None,
                "min": float(desc.get("min", 0.0)) if not pd.isna(desc.get("min")) else None,
                "25%": float(desc.get("25%", 0.0)) if not pd.isna(desc.get("25%")) else None,
                "50%": float(desc.get("50%", 0.0)) if not pd.isna(desc.get("50%")) else None,
                "75%": float(desc.get("75%", 0.0)) if not pd.isna(desc.get("75%")) else None,
                "max": float(desc.get("max", 0.0)) if not pd.isna(desc.get("max")) else None,
            }
        else:
            # Categorical or Date
            value_counts = col_data.value_counts().head(5)
            top_values = []
            for val, freq in value_counts.items():
                top_values.append({
                    "value": str(val),
                    "frequency": int(freq)
                })
            
            summary_stats[col_name] = {
                "count": int(col_data.count()),
                "unique": unique_count,
                "top_values": top_values
            }
            
    # Detect candidate date and identifier columns
    potential_dates = []
    potential_ids = []
    
    for col in columns_info:
        col_name = col["name"]
        
        # Check date keyword matching or format matching
        col_lower = col_name.lower()
        is_date_keyword = any(kw in col_lower for kw in ["date", "time", "year", "month", "day", "created", "updated"])
        
        if is_date_keyword and col["type"] == "Text":
            # Try to parse a small sample as date
            sample = df[col_name].dropna().head(10)
            parsed_sample_count = 0
            for val in sample:
                try:
                    pd.to_datetime(val)
                    parsed_sample_count += 1
                except (ValueError, TypeError):
                    break
            if parsed_sample_count > 0 and parsed_sample_count == len(sample):
                potential_dates.append(col_name)
                col["type"] = "DateTime"  # Update type to DateTime
        elif col["type"] == "DateTime":
            potential_dates.append(col_name)
            
        # Check ID candidate (Numeric or Text with high uniqueness and keyword "id" / "key" / "code" or 100% uniqueness)
        is_id_keyword = any(kw in col_lower for kw in ["id", "key", "code", "index", "pk"])
        if (is_id_keyword and col["unique_count"] == row_count) or (col["unique_count"] == row_count and row_count > 1):
            potential_ids.append(col_name)
            
    profile_data = {
        "duplicate_rows": duplicate_rows,
        "potential_dates": potential_dates,
        "potential_identifiers": potential_ids,
        "correlations": calculate_correlations(df)
    }
    
    return {
        "row_count": row_count,
        "col_count": col_count,
        "schema_metadata": columns_info,
        "summary_stats": summary_stats,
        "profile_data": profile_data
    }

def detect_column_type(series: pd.Series) -> str:
    """Helper to detect a simplified text type from pandas dtype."""
    if ptypes := pd.api.types.is_numeric_dtype(series):
        if pd.api.types.is_bool_dtype(series):
            return "Boolean"
        if pd.api.types.is_integer_dtype(series):
            return "Integer"
        return "Float"
    elif pd.api.types.is_datetime64_any_dtype(series):
        return "DateTime"
    elif pd.api.types.is_bool_dtype(series):
        return "Boolean"
    
    # Try parsing objects
    sample = series.dropna().head(5)
    if len(sample) == 0:
        return "Text"
        
    # Check if they are all boolean equivalents (True/False, Yes/No)
    unique_vals = set(str(v).lower() for v in sample)
    if unique_vals.issubset({"true", "false", "yes", "no", "t", "f", "1", "0"}):
        return "Boolean"
        
    return "Text"

def calculate_correlations(df: pd.DataFrame) -> Dict[str, Dict[str, float]]:
    """Calculates Pearson correlation matrix for numeric columns."""
    numeric_df = df.select_dtypes(include=[np.number])
    if len(numeric_df.columns) < 2:
        return {}
    
    try:
        corr_matrix = numeric_df.corr().replace({np.nan: None})
        corr_dict = {}
        for col in corr_matrix.columns:
            corr_dict[col] = {}
            for other_col in corr_matrix.index:
                val = corr_matrix.loc[other_col, col]
                corr_dict[col][other_col] = float(val) if val is not None else None
        return corr_dict
    except Exception:
        return {}
