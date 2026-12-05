' Adds StudyFlow to your Windows Startup folder.
' Double-click this file once. Run "Disable start with Windows.vbs" to undo.
Option Explicit
Dim fso, shell, baseDir, target, link, shortcut
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
target = baseDir & "\StudyFlow Startup.vbs"
If Not fso.FileExists(target) Then
  MsgBox "StudyFlow Startup.vbs is missing from:" & vbCrLf & baseDir, 16, "StudyFlow"
  WScript.Quit
End If
link = shell.SpecialFolders("Startup") & "\StudyFlow.lnk"
Set shortcut = shell.CreateShortcut(link)
shortcut.TargetPath = shell.ExpandEnvironmentStrings("%SystemRoot%") & "\System32\wscript.exe"
shortcut.Arguments = """" & target & """"
shortcut.WorkingDirectory = baseDir
shortcut.WindowStyle = 7
shortcut.Description = "Open StudyFlow at sign-in"
shortcut.Save
MsgBox "Done. StudyFlow will now open in its own window when you sign in to Windows." & vbCrLf & vbCrLf & _
       "To stop this, run Disable start with Windows.vbs.", 64, "StudyFlow"
