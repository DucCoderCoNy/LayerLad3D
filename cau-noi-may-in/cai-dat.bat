@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Cai dat cau noi may in - LayerLab 3D
where node >nul 2>nul
if errorlevel 1 (
  echo Chua cai Node.js. Hay tai ban LTS tai https://nodejs.org roi cai dat, sau do chay lai file nay.
  start https://nodejs.org
  pause
  exit /b
)
echo Dang tai thu vien can thiet (lan dau mat 1-2 phut)...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 (
  echo Tai thu vien that bai. Kiem tra mang Internet roi chay lai.
  pause
  exit /b
)
node cai-dat.js
pause
