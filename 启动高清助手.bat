@echo off
chcp 65001 >nul
title Python 学习工作台 · 高清助手
where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未找到 Node.js。请先安装：https://nodejs.org （ LTS 版即可）
  echo 安装后重新双击本文件。
  pause
  exit /b 1
)
node "%~dp0tools\hd-server.cjs" --open %*
echo.
echo 高清助手已退出。
pause