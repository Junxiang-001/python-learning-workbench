Option Explicit

Dim shell, fs, scriptDir, nodePath, serverPath, command, result
Set shell = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
scriptDir = fs.GetParentFolderName(WScript.ScriptFullName)
serverPath = fs.BuildPath(scriptDir, "hd-server.cjs")
nodePath = shell.ExpandEnvironmentStrings("%ProgramFiles%\nodejs\node.exe")
If Not fs.FileExists(nodePath) Then nodePath = "node.exe"
command = Chr(34) & nodePath & Chr(34) & " " & Chr(34) & serverPath & Chr(34) & " --open"
On Error Resume Next
result = shell.Run(command, 0, False)
If Err.Number <> 0 Then MsgBox "Could not start Python Workbench. Check Node.js and try again.", vbExclamation, "Python Workbench"
