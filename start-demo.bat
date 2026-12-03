@echo off
rem Demo: only Shot 01 (Hero + Proof-of-Work) and Shot 02 (Wallet)
cd /d "%~dp0"
start "" "http://localhost:5182/?demo"
python serve.py 5182
