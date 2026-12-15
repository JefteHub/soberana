# Empacota a marca existente nos dois formatos BMP aceitos pelo NSIS.
Add-Type -AssemblyName System.Drawing
$logo = [Drawing.Image]::FromFile((Resolve-Path "$PSScriptRoot/../ui/soberana.png"))
function Exportar-Banner([int]$w,[int]$h,[string]$nome) {
    $bmp = New-Object Drawing.Bitmap($w,$h,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.Clear([Drawing.Color]::FromArgb(15,31,54))
    $azul = New-Object Drawing.SolidBrush([Drawing.Color]::FromArgb(24,50,83))
    $estilo = New-Object Drawing.StringFormat
    $estilo.Alignment = 'Center'
    if ($h -gt 100) {
        for ($i=0; $i -lt 4; $i++) {for ($j=0; $j -lt 4; $j++) {
            if (($i+$j)%2) {$g.FillRectangle($azul,41*$i,192+41*$j,41,41)}
        }}
        $g.DrawImage($logo,26,46,112,112)
        $fonte = New-Object Drawing.Font('Segoe UI',16,[Drawing.FontStyle]::Bold)
        $g.DrawString('Soberana',$fonte,[Drawing.Brushes]::White,82,166,$estilo)
    } else {
        $g.DrawImage($logo,9,8,40,40)
        $fonte = New-Object Drawing.Font('Segoe UI',12,[Drawing.FontStyle]::Bold)
        $g.DrawString('Soberana',$fonte,[Drawing.Brushes]::White,98,16,$estilo)
    }
    $bmp.Save("$PSScriptRoot/../src-tauri/icons/$nome.bmp",[Drawing.Imaging.ImageFormat]::Bmp)
    $g.Dispose(); $bmp.Dispose(); $estilo.Dispose(); $fonte.Dispose(); $azul.Dispose();
}
Exportar-Banner 150 57 cabecalho
Exportar-Banner 164 314 lateral
$logo.Dispose()
