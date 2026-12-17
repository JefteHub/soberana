@echo off
setlocal
cd /d "%~dp0"
git credential-manager github login --username JefteHub --browser --force
if not errorlevel 1 py -3.11 -B ferramentas\publicar.py --conta
pause
