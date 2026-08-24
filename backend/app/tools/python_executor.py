import pandas as pd
from typing import Dict, Any
from app.utils.sandbox import run_sandboxed_pandas

def execute_python_analysis(filepath: str, code_str: str) -> Dict[str, Any]:
    """Reads the dataset and executes Python/Pandas operations inside a restricted sandbox."""
    try:
        df = pd.read_csv(filepath)
    except Exception as e:
        return {
            "success": False,
            "error": f"Failed to load dataset for Python execution: {str(e)}"
        }
        
    sandbox_res = run_sandboxed_pandas(df, code_str)
    return sandbox_res
