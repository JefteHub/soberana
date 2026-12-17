@echo off
setlocal
cd /d "%~dp0"
py -3.11 -B ferramentas\publicar.py
if errorlevel 1 echo Publicacao nao concluida.
pause
