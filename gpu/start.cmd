@echo off
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
if exist "..\tmp\gpulibs\pyopencl" set "PYTHONPATH=%CD%\..\tmp\gpulibs;%PYTHONPATH%"
if exist ".venv\Scripts\python.exe" (
 ".venv\Scripts\python.exe" server.py
) else (
 python server.py
)
if errorlevel 1 pause

