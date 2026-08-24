import pandas as pd
from typing import Dict, Any

def get_dataset_schema(filepath: str) -> Dict[str, Any]:
    """Retrieves basic schema information including dimensions and column types."""
    try:
        df = pd.read_csv(filepath)
        columns_info = {}
        for col in df.columns:
            columns_info[col] = str(df[col].dtype)
            
        return {
            "success": True,
            "row_count": len(df),
            "col_count": len(df.columns),
            "columns": columns_info
        }
    except Exception as e:
        return {
            "success": False,
            "error": f"Failed to retrieve schema: {str(e)}"
        }
