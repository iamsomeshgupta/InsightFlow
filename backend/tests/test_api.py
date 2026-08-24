import pytest
from app.utils.security import get_password_hash, verify_password, create_access_token, decode_access_token
from app.utils.sandbox import run_sandboxed_pandas
from app.tools.sql import validate_sql_query
import pandas as pd

def test_password_hashing():
    """Verify that password hashing and validation work properly."""
    pwd = "my_secure_password_123"
    hashed = get_password_hash(pwd)
    
    assert hashed != pwd
    assert verify_password(pwd, hashed) is True
    assert verify_password("wrong_password", hashed) is False

def test_jwt_token_flow():
    """Verify JWT access token encryption and decoding."""
    subject = "user_id_987654"
    token = create_access_token(subject)
    
    decoded = decode_access_token(token)
    assert decoded == subject

def test_python_sandbox_safety():
    """Verify that dangerous imports and calls are blocked by python sandbox."""
    df = pd.DataFrame({"sales": [100, 200, 300]})
    
    # 1. Unsafe call: import os
    code_unsafe = "import os\nresult = os.getcwd()"
    res = run_sandboxed_pandas(df, code_unsafe)
    assert res["success"] is False
    assert "Unsafe code detected" in res["error"]

    # 2. Unsafe call: open file
    code_unsafe_open = "result = open('config.py').read()"
    res = run_sandboxed_pandas(df, code_unsafe_open)
    assert res["success"] is False
    assert "Unsafe code detected" in res["error"] or "not defined" in res["error"]

    # 3. Safe operation
    code_safe = "result = df['sales'].sum()"
    res = run_sandboxed_pandas(df, code_safe)
    assert res["success"] is True
    assert res["result"] == "600"

def test_sql_safety_check():
    """Verify that data-modifying queries are rejected by SQL safety checker."""
    # 1. Valid SELECT
    query_valid = "SELECT name, revenue FROM dataset WHERE sales > 100 ORDER BY revenue DESC;"
    try:
        validate_sql_query(query_valid)
    except ValueError:
        pytest.fail("Valid read-only query was incorrectly rejected.")

    # 2. Invalid DROP
    query_invalid_drop = "DROP TABLE dataset;"
    with pytest.raises(ValueError) as excinfo:
        validate_sql_query(query_invalid_drop)
    assert "Unauthorized SQL operation detected" in str(excinfo.value)

    # 3. Invalid UPDATE
    query_invalid_update = "UPDATE dataset SET revenue = 0 WHERE region = 'North';"
    with pytest.raises(ValueError) as excinfo:
        validate_sql_query(query_invalid_update)
    assert "Unauthorized SQL operation detected" in str(excinfo.value)
