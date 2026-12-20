$ErrorActionPreference='Stop'
$word=New-Object -ComObject Word.Application
$word.Visible=$false
$word.DisplayAlerts=0
try {
$doc=$word.Documents.Open((Resolve-Path docs/Inkwell.docx).Path,$false,$true)
$doc.ExportAsFixedFormat((Join-Path $PWD 'docs/Inkwell.pdf'),17)
$doc.Close(0)
}finally{$word.Quit()}