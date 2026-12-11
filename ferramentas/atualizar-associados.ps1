# Atualiza os dados de associados a partir da planilha "Controle de Associados" (Google Sheets).
# Uso:  powershell -ExecutionPolicy Bypass -File .\ferramentas\atualizar-associados.ps1
#
# Gera dois arquivos:
#   dados\associados-resumo.json         PÚBLICO: só os totais de ativos e inativos (sem nomes nem e-mails)
#   <Registros>\associados.csv           PRIVADO (fora do site): número AEP, e-mail, vencimento e situação de cada
#                                        associado. O serve.ps1 usa este arquivo para conferir o login.
# O número AEP de cada pessoa fica guardado no associados.csv e não muda entre atualizações; quem entra na
# planilha recebe o próximo número livre.
#
# Regras: aba Anual → ativo se o vencimento (coluna A) ainda não passou; aba Mensal → ativo se a coluna
# Status for "ATIVO".
param(
  [string]$Planilha = 'https://docs.google.com/spreadsheets/d/1JL9HHG6QtGEpCQbom9zNy9Qs4WiFTyiC/export?format=xlsx',
  [string]$Registros = ''
)
$ErrorActionPreference = 'Stop'
$site = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
if (-not $Registros) { $Registros = Join-Path (Split-Path -Parent $site) 'AEP - Registros' }
New-Item -ItemType Directory -Force $Registros | Out-Null
$utf8 = New-Object Text.UTF8Encoding $false
$utf8bom = New-Object Text.UTF8Encoding $true

# 1) baixa e descompacta a planilha (pasta temporária, apagada no fim)
$tmp = Join-Path $env:TEMP ('aep-planilha-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $tmp | Out-Null
try {
  Invoke-WebRequest -UseBasicParsing $Planilha -OutFile "$tmp\p.xlsx"
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::ExtractToDirectory("$tmp\p.xlsx", "$tmp\x")

  [xml]$ss = [IO.File]::ReadAllText("$tmp\x\xl\sharedStrings.xml", [Text.Encoding]::UTF8)
  $S = @($ss.sst.si | ForEach-Object { if ($_.t) { if ($_.t.'#text') { $_.t.'#text' } else { [string]$_.t } } else { ($_.r | ForEach-Object { if ($_.t.'#text') { $_.t.'#text' } else { [string]$_.t } }) -join '' } })
  [xml]$wb = [IO.File]::ReadAllText("$tmp\x\xl\workbook.xml", [Text.Encoding]::UTF8)
  [xml]$rels = [IO.File]::ReadAllText("$tmp\x\xl\_rels\workbook.xml.rels", [Text.Encoding]::UTF8)
  function Read-Aba([string]$nome) {
    $sh = $wb.workbook.sheets.sheet | Where-Object { $_.name -like "*$nome*" } | Select-Object -First 1
    if (-not $sh) { return @() }
    $rid = $sh.GetAttribute('id', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
    $target = ($rels.Relationships.Relationship | Where-Object { $_.Id -eq $rid }).Target -replace '^/xl/', ''
    [xml]$x = [IO.File]::ReadAllText("$tmp\x\xl\$target", [Text.Encoding]::UTF8)
    foreach ($r in $x.worksheet.sheetData.row) {
      if ([int]$r.r -lt 2) { continue }
      $a = New-Object string[] 20
      foreach ($c in $r.c) {
        $l = ($c.r -replace '\d', ''); $i = 0; foreach ($ch in $l.ToCharArray()) { $i = $i * 26 + ([int]$ch - 64) }; $i--
        if ($i -ge 20) { continue }
        $v = $c.v; if ($c.t -eq 's') { $v = $S[[int]$v] } elseif ($c.t -eq 'inlineStr') { $v = $c.is.t }
        $a[$i] = ([string]$v).Trim()
      }
      , $a
    }
  }
  function Get-Data([string]$v) {
    if ($v -match '^\d+(\.\d+)?$') { return [DateTime]::FromOADate([double]$v).Date }
    if ($v -match '^(\d{1,2})/(\d{1,2})/(\d{4})$') { $y = [int]$matches[3]; $m = [int]$matches[2]; $d = [Math]::Min([int]$matches[1], [DateTime]::DaysInMonth($y, $m)); return New-Object DateTime $y, $m, $d }
    return $null
  }
  $hoje = (Get-Date).Date
  $pessoas = @()
  foreach ($a in (Read-Aba 'Anual')) {
    if (-not $a[1]) { continue }
    $venc = Get-Data $a[0]
    $pessoas += [pscustomobject]@{ nome = $a[1]; email = ([string]$a[2]).ToLower(); plano = 'anual'; venc = $venc; ativo = [bool]($venc -and $venc -ge $hoje) }
  }
  foreach ($a in (Read-Aba 'Mensal')) {
    if (-not $a[0]) { continue }
    $pessoas += [pscustomobject]@{ nome = $a[0]; email = ([string]$a[1]).ToLower(); plano = 'mensal'; venc = $null; ativo = ($a[10] -match '^ativo$') }
  }
  # a mesma pessoa nos dois planos conta uma vez (fica o registro ativo)
  $chave = { param($p) if ($p.email) { $p.email } else { 'nome:' + $p.nome.ToLower() } }
  $unicos = [ordered]@{}
  foreach ($p in $pessoas) { $k = & $chave $p; if (-not $unicos.Contains($k) -or ($p.ativo -and -not $unicos[$k].ativo)) { $unicos[$k] = $p } }

  # 2) números AEP estáveis: reaproveita os do associados.csv anterior
  $arq = Join-Path $Registros 'associados.csv'
  $num = @{}; $max = 0
  if (Test-Path $arq) {
    foreach ($l in ([IO.File]::ReadAllLines($arq, [Text.Encoding]::UTF8) | Select-Object -Skip 1)) {
      $c = $l.Split(';'); if ($c.Count -lt 3) { continue }
      $n = $c[0].Trim('"'); $k = $c[2].Trim('"'); if (-not $k) { $k = 'nome:' + $c[1].Trim('"').ToLower() }
      $num[$k] = $n; if ($n -match '(\d+)$') { $max = [Math]::Max($max, [int]$matches[1]) }
    }
  }
  if ($max -lt 123) { $max = 123 }   # AEP-0123 fica reservado para o usuário de demonstração
  $linhas = @('"Número AEP";"Nome";"E-mail";"Plano";"Vencimento";"Situação"')
  foreach ($k in $unicos.Keys) {
    $p = $unicos[$k]
    if (-not $num[$k]) { $max++; $num[$k] = 'AEP-' + $max.ToString('0000') }
    $linhas += ('"{0}";"{1}";"{2}";"{3}";"{4}";"{5}"' -f $num[$k], $p.nome.Replace('"', "'"), $p.email, $p.plano, $(if ($p.venc) { $p.venc.ToString('yyyy-MM-dd') } else { '' }), $(if ($p.ativo) { 'ativo' } else { 'inativo' }))
  }
  [IO.File]::WriteAllLines($arq, $linhas, $utf8bom)

  # 3) resumo público: só números
  $at = @($unicos.Values | Where-Object { $_.ativo }).Count; $in = $unicos.Count - $at
  $res = [ordered]@{ ativos = $at; inativos = $in; atualizado = $hoje.ToString('yyyy-MM-dd') }
  New-Item -ItemType Directory -Force (Join-Path $site 'dados') | Out-Null
  [IO.File]::WriteAllText((Join-Path $site 'dados\associados-resumo.json'), ($res | ConvertTo-Json -Compress), $utf8)
  "Associados: $at ativos, $in inativos (atualizado em $($res.atualizado))."
  "Lista privada: $arq"
} finally { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
