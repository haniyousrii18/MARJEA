param([string]$Out)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
New-Item -ItemType Directory -Force $Out | Out-Null
$app = New-Object -ComObject PowerPoint.Application
foreach ($l in 'EN','AR') {
  $f = Join-Path $here "Marjea_Design_Wireframes_Mockups_$l.pptx"
  $p = $app.Presentations.Open($f, $true, $false, $false)
  $p.SaveAs((Join-Path $here "Marjea_Design_Wireframes_Mockups_$l.pdf"), 32)
  $p.Export((Join-Path $Out $l), 'PNG', 1280, 800)
  $p.Close()
}
