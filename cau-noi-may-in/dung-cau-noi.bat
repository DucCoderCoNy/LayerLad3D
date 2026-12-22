@echo off
chcp 65001 >nul
curl -s -X POST http://127.0.0.1:1985/api/exit >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr "127.0.0.1:47913" ^| findstr LISTENING') do (
  taskkill /PID %%a /F >nul
  echo Da tat cau noi.
  goto :xong
)
echo Cau noi dang khong chay.
:xong
pause
