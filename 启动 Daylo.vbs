Set shell = CreateObject("WScript.Shell")
Set files = CreateObject("Scripting.FileSystemObject")
folder = files.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = folder
shell.Run Chr(34) & folder & "\runtime\electron.exe" & Chr(34) & " " & Chr(34) & folder & "\app" & Chr(34), 1, False
