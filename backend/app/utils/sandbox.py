import sys
import io
import re
import pandas as pd
import numpy as np
from typing import Dict, Any

# Regex to check for dangerous operations
FORBIDDEN_KEYWORDS = [
    r"\bimport\b", r"\bexec\b", r"\beval\b", r"\bopen\b", r"\bcompile\b",
    r"\bsystem\b", r"\bsubprocess\b", r"\bshutil\b", r"\bos\b", r"\bsys\b",
    r"\bsocket\b", r"\brequest\b", r"\bgetattr\b", r"\bsetattr\b", r"\bdelattr\b",
    r"\b__import__\b", r"\b__builtins__\b", r"\b__class__\b", r"\b__subclasses__\b"
]

def check_code_safety(code_str: str) -> None:
    """Scans the code for blacklisted system commands and keywords."""
    for pattern in FORBIDDEN_KEYWORDS:
        if re.search(pattern, code_str):
            raise ValueError(f"Unsafe code detected: forbidden keyword/pattern '{pattern.replace(r'\b', '')}'")

def run_sandboxed_pandas(df: pd.DataFrame, code_str: str) -> Dict[str, Any]:
    """
    Executes pandas operations in a sandboxed dictionary.
    The code has access to the dataframe as 'df', pandas as 'pd', and numpy as 'np'.
    """
    # 1. Clean and check safety
    try:
        check_code_safety(code_str)
    except ValueError as e:
        return {"result": None, "stdout": "", "error": str(e), "success": False}
        
    # 2. Redirect stdout
    old_stdout = sys.stdout
    redirected_output = io.StringIO()
    sys.stdout = redirected_output
    
    # 3. Create sandboxed globals/locals
    # Completely block __builtins__ from exposing import / file writes
    safe_builtins = {
        "abs": abs, "all": all, "any": any, "bin": bin, "bool": bool, "chr": chr,
        "dict": dict, "dir": dir, "divmod": divmod, "enumerate": enumerate, "filter": filter,
        "float": float, "format": format, "hash": hash, "hex": hex, "id": id, "int": int,
        "isinstance": isinstance, "issubclass": issubclass, "iter": iter, "len": len,
        "list": list, "map": map, "max": max, "min": min, "next": next, "oct": oct,
        "ord": ord, "pow": pow, "print": print, "range": range, "repr": repr, "reversed": reversed,
        "round": round, "set": set, "slice": slice, "sorted": sorted, "str": str, "sum": sum,
        "tuple": tuple, "type": type, "zip": zip,
        "ValueError": ValueError, "TypeError": TypeError, "KeyError": KeyError, "IndexError": IndexError
    }
    
    sandbox_locals = {
        "df": df.copy(),  # Provide a copy to prevent in-place modification of base data
        "pd": pd,
        "np": np,
        "result": None    # Agent should save output here
    }
    
    sandbox_globals = {
        "__builtins__": safe_builtins
    }
    
    # 4. Execute
    success = True
    error_msg = ""
    try:
        # We strip indentation / cleanup whitespace
        exec(code_str, sandbox_globals, sandbox_locals)
    except Exception as e:
        success = False
        error_msg = f"{type(e).__name__}: {str(e)}"
    finally:
        # Restore stdout
        sys.stdout = old_stdout
        
    stdout_content = redirected_output.getvalue()
    
    # Extract output: check if the code defined 'result' or if we can read stdout
    result_val = sandbox_locals.get("result")
    
    # Format result if it is a dataframe or series to be readable
    if isinstance(result_val, (pd.DataFrame, pd.Series)):
        # Limit rows for trace readability
        result_formatted = result_val.head(30).to_string()
        if len(result_val) > 30:
            result_formatted += f"\n... [Truncated: {len(result_val) - 30} more rows]"
    else:
        result_formatted = str(result_val) if result_val is not None else None
        
    return {
        "result": result_formatted,
        "stdout": stdout_content,
        "error": error_msg,
        "success": success
    }
