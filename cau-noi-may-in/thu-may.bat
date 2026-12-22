@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Thu ket noi 1 may in
set /p IP=Nhap IP may in (vi du 192.168.1.50): 
set CODE=
set /p CODE=Access Code (chi may Bambu Lab, may khac bam Enter): 
node cau-noi.js --thu %IP% %CODE%
pause
