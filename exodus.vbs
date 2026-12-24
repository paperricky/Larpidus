' Opens Exodus without a console window.
Option Explicit
Dim shell, fso, here, launch
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
launch = fso.BuildPath(here, "launch.cmd")
shell.Run """" & launch & """", 0, False
