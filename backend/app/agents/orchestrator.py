import os
import json
import re
import time
from typing import Dict, Any, List, Optional
import google.generativeai as genai
from openai import OpenAI

from app.config import settings
from app.tools.schema import get_dataset_schema
from app.tools.sql import execute_sql_query
from app.tools.python_executor import execute_python_analysis
from app.tools.chart_generator import generate_chart_config

# Helper to strip markdown JSON fences
def clean_json_response(text: str) -> str:
    # Look for ```json ... ``` blocks
    match = re.search(r"```json\s*(.*?)\s*```", text, re.DOTALL)
    if match:
        return match.group(1).strip()
    # Or ``` ... ``` blocks
    match = re.search(r"```\s*(.*?)\s*```", text, re.DOTALL)
    if match:
        return match.group(1).strip()
    return text.strip()

class AgentOrchestrator:
    def __init__(self, filepath: str):
        self.filepath = filepath
        self.llm_type = "gemini"
        self.client = None
        
        # Determine which model API to use
        if settings.GEMINI_API_KEY:
            genai.configure(api_key=settings.GEMINI_API_KEY)
            self.llm_type = "gemini"
        elif settings.OPENAI_API_KEY:
            self.client = OpenAI(api_key=settings.OPENAI_API_KEY)
            self.llm_type = "openai"
        else:
            raise ValueError("No LLM API keys configured. Please set GEMINI_API_KEY or OPENAI_API_KEY in your environment.")

    def _call_llm(self, system_prompt: str, user_prompt: str) -> str:
        """Helper to invoke LLM with a system and user prompt."""
        if self.llm_type == "gemini":
            model = genai.GenerativeModel(
                model_name="gemini-1.5-flash",
                system_instruction=system_prompt
            )
            # Add small safety params or configuration
            response = model.generate_content(
                user_prompt,
                generation_config=genai.types.GenerationConfig(
                    temperature=0.1,
                )
            )
            return response.text
        else:
            # OpenAI
            response = self.client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.1,
                response_format={"type": "json_object"}
            )
            return response.choices[0].message.content

    def execute_agent_loop(self, user_question: str, history: List[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Executes the ReAct loop: Planning -> Tool Calls -> Observation -> Loop -> Final Answer.
        """
        if history is None:
            history = []
            
        # Get schema to seed initial context
        schema_info = get_dataset_schema(self.filepath)
        schema_str = json.dumps(schema_info, indent=2)
        
        system_instruction = f"""You are a professional AI Data Analyst Agent. You help users explore, analyze, and visualize their datasets.
The user dataset file is loaded and available for your tools.

Your workspace is structured around a ReAct (Reasoning and Action) loop. You MUST respond exclusively in JSON format.
In every step, you must produce a JSON object with this exact structure:
{{
  "thought": "Reasoning for the current step. Explain what you need to do.",
  "plan": ["Step 1: ...", "Step 2: ..."], // A list of steps you plan to take to answer the question. Only include this on the FIRST step or when adjusting plans.
  "tool_call": {{
    "name": "name_of_tool", // Can be 'get_schema', 'execute_sql', 'run_python_pandas', or 'generate_chart'
    "arguments": {{
      // key-value arguments for the tool
    }}
  }} | null, // Set to null if you are ready to give the final answer
  "final_answer": "Your detailed, grounded answer explaining the analytical results to the user. Set to null if calling a tool."
}}

AVAILABLE TOOLS:
1. `get_schema`
   Arguments: None
   Description: Returns the dataset row count, column count, and data types.

2. `execute_sql`
   Arguments: {{"query": "SELECT ... FROM dataset ..."}}
   Description: Runs read-only DuckDB SQL queries over the in-memory 'dataset' table.
   Rules:
     - DO NOT perform modifications (no UPDATE, INSERT, DELETE, DROP, ALTER).
     - ALWAYS double check columns against schema before writing queries.
     - Keep results clean; do not select unnecessary columns.

3. `run_python_pandas`
   Arguments: {{"code": "pandas python script"}}
   Description: Runs restricted python pandas code. The dataframe is pre-loaded as 'df'.
   Rules:
     - You MUST assign your final output to the variable `result` (e.g., `result = df.groupby(...)`).
     - NO dangerous imports (no os, sys, subprocess, eval, open).
     - Best for custom math, regression, statistical models, or anomaly checks.

4. `generate_chart`
   Arguments: {{
     "chart_type": "bar" | "line" | "scatter" | "pie",
     "title": "A descriptive title",
     "x_axis": "column_name",
     "y_axis": ["column_name_1", "column_name_2"],
     "group_by": "optional_column_to_group_by"
   }}
   Description: Formats dataset values into a JSON structure for the frontend to render interactive graphs. Call this when the user explicitly requests a chart, or when visualizing comparisons/trends is highly helpful.

CRITICAL RULES:
1. DO NOT FABRICATE NUMERICAL RESULTS. Every statistic, count, or calculation you state in your final answer MUST come from actual tool outputs.
2. If a tool call fails, inspect the error returned and correct your syntax/query in the next step.
3. You can execute multiple tool calls sequentially, but you can only make ONE tool call per step.
4. Try to minimize steps. Solve the query in under {settings.MAX_AGENT_STEPS} steps.
"""

        # Initialize Loop variables
        steps_taken = []
        max_steps = settings.MAX_AGENT_STEPS
        current_plan = []
        final_answer = None
        charts_generated = []
        
        # Build conversation history context
        history_context = ""
        if history:
            history_context = "\n--- CONVERSATION HISTORY ---\n"
            for msg in history:
                history_context += f"{msg['role'].upper()}: {msg['content']}\n"
        
        user_prompt_base = f"""User Question: "{user_question}"
Dataset Schema Summary:
{schema_str}
{history_context}
"""

        for step in range(1, max_steps + 1):
            # Construct user prompt including prior step traces
            trace_str = ""
            if steps_taken:
                trace_str = "\n--- STEPS EXECUTED SO FAR ---\n"
                for idx, s in enumerate(steps_taken):
                    trace_str += f"Step {idx+1}:\n"
                    trace_str += f"  Thought: {s['thought']}\n"
                    if s.get("tool"):
                        trace_str += f"  Tool Called: {s['tool']}({json.dumps(s['args'])})\n"
                        trace_str += f"  Output: {s['output']}\n"
                        trace_str += f"  Status: {s['status']}\n"
                    if s.get("plan"):
                        trace_str += f"  Plan: {s['plan']}\n"
                        
            current_user_prompt = user_prompt_base + trace_str + f"\nEnsure your response is valid JSON and contains the 'thought', 'plan', 'tool_call', and 'final_answer' keys."
            
            # Invoke LLM
            start_time = time.time()
            try:
                llm_response = self._call_llm(system_instruction, current_user_prompt)
                clean_response = clean_json_response(llm_response)
                response_json = json.loads(clean_response)
            except Exception as e:
                # LLM outputting malformed text, force final step helper
                error_step = {
                    "thought": "Failed to parse LLM JSON output. Generating final answer with safety recovery.",
                    "tool": None,
                    "args": None,
                    "output": f"JSON Parsing Error: {str(e)}",
                    "status": "error",
                    "latency": time.time() - start_time
                }
                steps_taken.append(error_step)
                break
                
            latency = time.time() - start_time
            
            # Parse response parts
            thought = response_json.get("thought", "")
            plan = response_json.get("plan", [])
            tool_call = response_json.get("tool_call")
            final_ans_cand = response_json.get("final_answer")
            
            if plan:
                current_plan = plan
                
            if final_ans_cand:
                final_answer = final_ans_cand
                steps_taken.append({
                    "thought": thought,
                    "tool": None,
                    "args": None,
                    "output": "Final Answer compile",
                    "status": "success",
                    "latency": latency
                })
                break
                
            # Execute tool call
            if tool_call:
                tool_name = tool_call.get("name")
                tool_args = tool_call.get("arguments", {})
                
                tool_output = ""
                status_str = "success"
                
                try:
                    if tool_name == "get_schema":
                        res = get_dataset_schema(self.filepath)
                        tool_output = json.dumps(res)
                    elif tool_name == "execute_sql":
                        query = tool_args.get("query", "")
                        res = execute_sql_query(self.filepath, query)
                        tool_output = json.dumps(res)
                        if not res.get("success"):
                            status_str = "failed"
                    elif tool_name == "run_python_pandas":
                        code = tool_args.get("code", "")
                        res = execute_python_analysis(self.filepath, code)
                        tool_output = json.dumps(res)
                        if not res.get("success"):
                            status_str = "failed"
                    elif tool_name == "generate_chart":
                        chart_type = tool_args.get("chart_type", "bar")
                        title = tool_args.get("title", "Chart")
                        x_axis = tool_args.get("x_axis")
                        y_axis = tool_args.get("y_axis")
                        group_by = tool_args.get("group_by")
                        
                        if not x_axis or not y_axis:
                            raise ValueError("x_axis and y_axis arguments are required for charting")
                            
                        # If y_axis is a string, cast to list
                        if isinstance(y_axis, str):
                            y_axis = [y_axis]
                            
                        chart_res = generate_chart_config(
                            self.filepath, chart_type, title, x_axis, y_axis, group_by
                        )
                        
                        if chart_res.get("success"):
                            charts_generated.append(chart_res["config"])
                            tool_output = f"Chart generated successfully: {title}"
                        else:
                            tool_output = f"Chart generation failed: {chart_res.get('error')}"
                            status_str = "failed"
                    else:
                        tool_output = f"Unknown tool: '{tool_name}'"
                        status_str = "failed"
                except Exception as ex:
                    tool_output = f"Exception executing tool '{tool_name}': {str(ex)}"
                    status_str = "failed"
                    
                steps_taken.append({
                    "thought": thought,
                    "tool": tool_name,
                    "args": tool_args,
                    "output": tool_output,
                    "status": status_str,
                    "latency": latency
                })
            else:
                # Neither tool call nor final answer provided
                steps_taken.append({
                    "thought": thought,
                    "tool": None,
                    "args": None,
                    "output": "No action taken by agent",
                    "status": "warning",
                    "latency": latency
                })
                break
                
        # If max steps reached without final answer, synthesize final answer
        if not final_answer:
            recovery_prompt = f"""You have executed several analysis steps but haven't outputted a final answer.
Here is the trace of steps:
{json.dumps(steps_taken, indent=2)}

Please write a final grounded response summarizing your findings to answer the user's question: "{user_question}".
Do not execute more tools. Just output the final explanation text directly.
"""
            try:
                final_answer = self._call_llm(
                    "You are a helpful data analyst summarizing analysis findings.",
                    recovery_prompt
                )
            except Exception as e:
                final_answer = f"I apologize, but I encountered an error during my analysis process: {str(e)}"
                
        return {
            "plan": current_plan,
            "trace": steps_taken,
            "final_answer": final_answer,
            "charts": charts_generated
        }
