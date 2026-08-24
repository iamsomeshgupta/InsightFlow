import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from typing import List, Dict, Any

def detect_anomalies(filepath: str) -> List[Dict[str, Any]]:
    """
    Scans the dataset for statistical deviations and multi-dimensional anomalies
    using Z-scores and Isolation Forest models.
    """
    anomalies = []
    try:
        df = pd.read_csv(filepath)
    except Exception as e:
        return [{"type": "error", "message": f"Failed to load dataset: {str(e)}"}]

    row_count = len(df)
    if row_count < 5:
        # Too small to compute meaningful anomalies
        return []

    # Get numeric columns
    numeric_df = df.select_dtypes(include=[np.number]).dropna()
    numeric_cols = list(numeric_df.columns)
    
    if not numeric_cols:
        return []

    # 1. Univariate Statistical Anomalies (Z-Score)
    for col in numeric_cols:
        col_data = df[col].dropna()
        if len(col_data) < 5:
            continue
            
        mean = col_data.mean()
        std = col_data.std()
        
        if std == 0:
            continue
            
        # Calculate Z-Scores
        z_scores = (col_data - mean) / std
        outliers = df[z_scores.abs() > 3]
        
        # Take up to 5 most severe outliers per column to prevent spamming
        sorted_outliers = outliers.iloc[z_scores.loc[outliers.index].abs().argsort()[::-1]].head(5)
        
        for idx, row in sorted_outliers.iterrows():
            val = row[col]
            z_val = (val - mean) / std
            anomalies.append({
                "type": "univariate",
                "column": col,
                "row_index": int(idx),
                "value": float(val) if not pd.isna(val) else None,
                "reason": f"Statistical outlier: Value {val:,.2f} has a Z-score of {z_val:.2f} (exceeds standard 3-sigma deviation from mean of {mean:,.2f}).",
                "severity": "high" if abs(z_val) > 4 else "medium"
            })

    # 2. Multivariate Anomalies (Isolation Forest)
    # Perform this if there are 2 or more numerical columns and enough rows
    if len(numeric_cols) >= 2 and len(numeric_df) > 20:
        try:
            # We scale or fill columns first, drop null rows
            X = numeric_df[numeric_cols].values
            
            # Fit Isolation Forest
            # contamination defines the proportion of outliers (default 2% here)
            clf = IsolationForest(contamination=0.02, random_state=42)
            preds = clf.fit_predict(X)
            
            # Find anomaly indices
            anomaly_indices = np.where(preds == -1)[0]
            
            # Map back to original dataframe indices
            original_indices = numeric_df.index[anomaly_indices]
            
            # Limit to top 5 anomalies
            for idx in original_indices[:5]:
                row = df.loc[idx]
                metrics_summary = ", ".join([f"'{c}': {row[c]:,.2f}" for c in numeric_cols[:3] if not pd.isna(row[c])])
                
                anomalies.append({
                    "type": "multivariate",
                    "column": "Multiple Columns",
                    "row_index": int(idx),
                    "value": None,
                    "reason": f"Multi-dimensional anomaly detected at row index {idx} with values ({metrics_summary}). The combination of values is statistically highly improbable compared to normal row distributions.",
                    "severity": "medium"
                })
        except Exception as e:
            # Log forest errors silently or output warning
            print(f"Isolation Forest error: {str(e)}")

    # Sort anomalies by row index
    anomalies.sort(key=lambda x: x.get("row_index", 0))
    return anomalies
