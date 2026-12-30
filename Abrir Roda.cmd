@echo off
rem Abre a Roda sem instalar. Ela mesma liga o servidor.
cd /d "%~dp0"
if not exist node_modules call npm install
if not exist desktop\node_modules call npm --prefix desktop install
call npm --prefix desktop start
