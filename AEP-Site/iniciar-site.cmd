@echo off
rem Abre o site da AEP no PC: inicia o servidor local e o navegador em http://localhost:8080
cd /d "%~dp0"
start "" http://localhost:8080/
powershell -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
