# Conta as linhas (boulders / vias) de cada croqui digital e grava dados/contagem.json.
# O site usa esse arquivo para mostrar o número real (ex.: "1.920 boulders em 15 croquis" no PEP Boulders).
# Rode depois de mudar qualquer croquis/<id>/croqui.json (Marcelo, 14/12/2026). serve.ps1 também roda ao iniciar.
#   powershell -File ferramentas\contar-linhas.ps1
$raiz = Split-Path $PSScriptRoot -Parent
$out = [ordered]@{ atualizado = (Get-Date -Format 'yyyy-MM-dd'); setores = [ordered]@{} }
Get-ChildItem (Join-Path $raiz 'croquis') -Directory | Sort-Object Name | ForEach-Object {
  $f = Join-Path $_.FullName 'croqui.json'
  if (-not (Test-Path $f)) { return }
  try { $j = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } catch { Write-Warning "$($_.Name): $_"; return }
  # boulder: blocks[] e groups[] (linhas sem foto); esportiva: sectors[].blocks[]
  $caixas = @($j.blocks) + @($j.groups) + @($j.sectors | ForEach-Object { $_.blocks }) | Where-Object { $_ }
  $ids = @{}
  foreach ($c in $caixas) { foreach ($p in @($c.problems)) { if ($p) { $k = if ($p.id) { [string]$p.id } else { $c.name + '|' + $p.name }; $ids[$k] = 1 } } }
  $out.setores[$_.Name] = $ids.Count
}
$destino = Join-Path $raiz 'dados\contagem.json'
[IO.File]::WriteAllText($destino, ($out | ConvertTo-Json -Depth 4), (New-Object Text.UTF8Encoding $false))
Write-Host "Gravado $destino ($($out.setores.Count) croquis)"
