import duckdb
import pandas as pd
import re
from typing import Dict, Any

# Safety keywords to block SQL modifications
FORBIDDEN_SQL = [
    r"\binsert\b", r"\bupdate\b", r"\bdelete\b", r"\bdrop\b", r"\balter\b",
    r"\bcreate\b", r"\breplace\b", r"\btruncate\b", r"\bgrant\b", r"\brevoke\b",
    r"\bpragma\b", r"\battach\b", r"\bdetach\b", r"\bcopy\b", r"\binstall\b", r"\bload\b"
]

def validate_sql_query(query: str) -> None:
    """Scans the query for forbidden words/statements to guarantee read-only operations."""
    query_lower = query.lower()
    for pattern in FORBIDDEN_SQL:
        if re.search(pattern, query_lower):
            raise ValueError(f"Unauthorized SQL operation detected: contains forbidden keyword '{pattern.replace(r'\b', '')}'")

def execute_sql_query(filepath: str, query: str, limit: int = 50) -> Dict[str, Any]:
    """
    Loads the CSV into an in-memory DuckDB table called 'dataset'
    and runs the validated read-only SELECT query.
    """
    try:
        validate_sql_query(query)
    except ValueError as e:
        return {"success": False, "error": str(e)}
        
    con = duckdb.connect(database=":memory:")
    try:
        # Load CSV using DuckDB's native read_csv
        con.execute(f"CREATE TABLE dataset AS SELECT * FROM read_csv_auto('{filepath.replace('\\', '/')}');")
        
        # Execute query
        relation = con.execute(query)
        df = relation.df()
        
        # Limit rows returned to prevent bloating context window
        row_count = len(df)
        df_sliced = df.head(limit)
        
        # Format results
        records = df_sliced.to_dict(orient="records")
        
        return {
            "success": True,
            "total_rows": row_count,
            "columns": list(df.columns),
            "data": records,
            "truncated": row_count > limit
        }
    except Exception as e:
        return {
            "success": False,
            "error": f"DuckDB SQL Execution Error: {str(e)}"
        }
    finally:
        con.close()
