# Puts all pictures of a folder next to each other, five in a row.
param([string]$Folder, [string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$pictures = @(Get-ChildItem "$Folder\*.png" | Sort-Object Name | ForEach-Object { [Drawing.Image]::FromFile($_.FullName) })
$w = $pictures[0].Width + 2; $h = $pictures[0].Height + 2
$sheet = New-Object Drawing.Bitmap ($w * [Math]::Min(5, $pictures.Count)), ($h * [int][Math]::Ceiling($pictures.Count / 5))
$g = [Drawing.Graphics]::FromImage($sheet)
for ($i = 0; $i -lt $pictures.Count; $i++) { $g.DrawImage($pictures[$i], ($i % 5) * $w, [int][Math]::Floor($i / 5) * $h, $w - 2, $h - 2) }
$sheet.Save($Out)
