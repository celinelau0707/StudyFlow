@echo off
rem StudyFlow - the original local-file version.
rem Kept so you can export your data from it after switching to the
rem notification-ready version. Opens index.html directly (file://).
setlocal enabledelayedexpansion
set "APP=%~dp0index.html"
set "APP2=!APP:\=/!"
set "URL=file:///!APP2: =%%20!"
set "PF=%ProgramFiles%"
set "PF86=%ProgramFiles(x86)%"
set "LAD=%LocalAppData%"
set "BROWSER="
for %%P in (
  "!PF!\Microsoft\Edge\Application\msedge.exe"
  "!PF86!\Microsoft\Edge\Application\msedge.exe"
  "!PF!\Google\Chrome\Application\chrome.exe"
  "!PF86!\Google\Chrome\Application\chrome.exe"
  "!LAD!\Google\Chrome\Application\chrome.exe"
) do (
  if not defined BROWSER if exist %%~P set "BROWSER=%%~P"
)
if defined BROWSER (
  start "" "!BROWSER!" --app="!URL!" --window-size=1500,970
) else (
  start "" "!APP!"
)
