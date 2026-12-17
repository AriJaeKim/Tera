@echo off
cd /d "%~dp0"
env\Scripts\python.exe launch.py
if errorlevel 1 (pause) else (start "" http://127.0.0.1:8765)
