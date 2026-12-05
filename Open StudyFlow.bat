@echo off
rem StudyFlow - one click to open.
rem Starts a tiny local server (127.0.0.1 only) so the browser treats the app
rem as a normal site and allows Windows notifications, then opens its window.
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0Launch StudyFlow.ps1"
