param([Parameter(Mandatory=$true)][string]$DocumentPath,[Parameter(Mandatory=$true)][string]$PdfPath)
$ErrorActionPreference = 'Stop'
$wordApp = $null
$document = $null
try {
 $wordApp = New-Object -ComObject Word.Application
 $wordApp.Visible = $false
 $wordApp.DisplayAlerts = 0
 $document = $wordApp.Documents.Open($DocumentPath, $false, $false)
 $null = $document.Fields.Update()
 foreach ($toc in $document.TablesOfContents) { $toc.Update() }
 $document.Repaginate()
 $document.Save()
 $document.ExportAsFixedFormat($PdfPath, 17, $false, 0, 0, 1, 1, 0, $true, $true, 1, $true, $true, $false)
 [pscustomobject]@{Pages=$document.ComputeStatistics(2);Words=$document.ComputeStatistics(0);Tables=$document.Tables.Count;Figures=$document.InlineShapes.Count;Contents=$document.TablesOfContents.Count} | ConvertTo-Json -Compress
} finally {
 if ($null -ne $document) { $document.Close(0) }
 if ($null -ne $wordApp) { $wordApp.Quit() }
}
