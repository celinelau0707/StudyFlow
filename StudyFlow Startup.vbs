' StudyFlow - opens the app quietly (without a console window).
' This file is what the Windows startup shortcut runs.
Option Explicit
Dim fso, shell, baseDir, batFile
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
batFile = baseDir & "\Open StudyFlow.bat"
If fso.FileExists(batFile) Then
  shell.Run """" & batFile & """", 0, False
End If
