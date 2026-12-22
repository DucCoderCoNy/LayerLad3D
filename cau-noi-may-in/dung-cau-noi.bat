@echo off
chcp 65001 >nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr "127.0.0.1:47913" ^| findstr LISTENING') do (
  taskkill /PID %%a /F >nul
  echo Da tat cau noi.
  goto :xong
)
echo Cau noi dang khong chay.
:xong
pause
