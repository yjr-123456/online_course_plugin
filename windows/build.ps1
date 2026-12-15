param([string]$OutDir = (Join-Path $PSScriptRoot '..\release\windows'))
$ErrorActionPreference = 'Stop'
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
$exe = Join-Path $OutDir 'PipNext.exe'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/out:$exe" "/lib:$framework\WPF" /r:UIAutomationClient.dll,UIAutomationTypes.dll,WindowsBase.dll,System.Windows.Forms.dll,System.Drawing.dll (Join-Path $PSScriptRoot 'PipNext.cs')
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'README.md'), (Join-Path $PSScriptRoot '..\LICENSE') -Destination $OutDir -Force
Write-Output $exe
