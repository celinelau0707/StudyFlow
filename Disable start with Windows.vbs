' Removes StudyFlow from your Windows Startup folder.
Option Explicit
Dim fso, shell, link
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
link = shell.SpecialFolders("Startup") & "\StudyFlow.lnk"
If fso.FileExists(link) Then
  fso.DeleteFile link, True
  MsgBox "StudyFlow will no longer open automatically when you sign in." & vbCrLf & vbCrLf & _
         "Your data and the app folder are untouched.", 64, "StudyFlow"
Else
  MsgBox "StudyFlow was not set to open automatically.", 64, "StudyFlow"
End If
