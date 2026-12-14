# Servidor local para pré-visualizar o site (não precisa instalar nada).
# Uso:  powershell -ExecutionPolicy Bypass -File .\serve.ps1     e abra http://localhost:8080
#
# Além de servir o site, recebe o registro de cada login (POST /api/registro) e grava, numa pasta FORA do site
# (para não ir parar no GitHub):
#   <Registros>\usuarios.csv           uma linha por cadastro novo (abre no Excel)
#   <Registros>\registro-acessos.csv   uma linha por login
#   <Registros>\emails\*.html          e-mail de boas-vindas gerado no primeiro acesso (pré-visualização: não é enviado)
param([int]$Port = 8080, [string]$Registros = '')
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Registros) { $Registros = Join-Path (Split-Path -Parent $root) 'AEP - Registros' }
New-Item -ItemType Directory -Force (Join-Path $Registros 'emails') | Out-Null
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='application/javascript; charset=utf-8';
  '.json'='application/json; charset=utf-8'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.svg'='image/svg+xml'; '.pdf'='application/pdf'; '.ico'='image/x-icon'; '.mp4'='video/mp4'; '.webp'='image/webp' }
$utf8bom = New-Object Text.UTF8Encoding $true

function ConvertTo-Cell([string]$s){
  $s = [string]$s; if ($s -match '^[=+\-@]') { $s = "'" + $s }          # evita fórmulas no Excel
  '"' + $s.Replace('"','""') + '"'
}
function Add-CsvRow([string]$file, [string[]]$head, [object[]]$vals){
  if (-not (Test-Path $file)) { [IO.File]::WriteAllText($file, (($head | ForEach-Object { ConvertTo-Cell $_ }) -join ';') + "`r`n", $utf8bom) }
  [IO.File]::AppendAllText($file, (($vals | ForEach-Object { ConvertTo-Cell $_ }) -join ';') + "`r`n", $utf8bom)
}
function Save-Registro($ev){
  $quando = try { ([DateTime]::Parse($ev.quando)).ToLocalTime().ToString('dd/MM/yyyy HH:mm:ss') } catch { (Get-Date).ToString('dd/MM/yyyy HH:mm:ss') }
  Add-CsvRow (Join-Path $Registros 'registro-acessos.csv') @('Data e hora','Tipo','Nome','E-mail','Nº AEP','Acesso','Página') @($quando,$ev.tipo,$ev.nome,$ev.email,$ev.aep,$ev.acesso,$ev.pagina)
  if ($ev.tipo -ne 'cadastro') { return }
  Add-CsvRow (Join-Path $Registros 'usuarios.csv') @('Cadastro em','Nome','E-mail','Nº AEP','Acesso') @($quando,$ev.nome,$ev.email,$ev.aep,$ev.acesso)
  return   # Entrar v3: o e-mail agora sai de Save-AcessoSite (conforme a anuidade); o de boas-vindas abaixo não é mais usado
  # e-mail de boas-vindas a partir do modelo emails/boas-vindas.html
  $tpl = [IO.File]::ReadAllText((Join-Path $root 'emails\boas-vindas.html'), [Text.Encoding]::UTF8)
  $enc = { param($v) [Net.WebUtility]::HtmlEncode([string]$v) }
  $p = 'style="margin:0 0 12px;font-size:16px;line-height:1.5"'
  $bloco = if ($ev.aep) {
    "<p $p>Como <b>associado AEP</b>, você tem acesso aos <b>croquis digitais</b>: marque cadenas e pegões em cada via e acompanhe sua evolução em <i>Minhas análises</i>.</p><p $p>Os croquis originais em PDF também estão liberados para baixar e imprimir.</p>"
  } else {
    "<p $p>Com o acesso por e-mail você pode <b>baixar os croquis originais em PDF</b> de cada pico.</p><p $p>Quer marcar suas cadenas nos croquis digitais e ver suas análises? <b>Associe-se à AEP</b> e informe seu número no perfil do site.</p>"
  }
  $site = 'http://localhost:' + $Port + '/'
  $html = $tpl.Replace('{{nome}}', (& $enc $ev.nome)).Replace('{{email}}', (& $enc $ev.email)).Replace('{{acesso}}', $(if ($ev.aep) { 'Associado AEP' } else { 'Somente e-mail' })).
    Replace('{{numero}}', $(if ($ev.aep) { & $enc $ev.aep } else { '–' })).Replace('{{data}}', $quando.Substring(0,10)).Replace('{{site}}', $site).Replace('{{bloco_acesso}}', $bloco)
  $safe = ([string]$ev.email) -replace '[^\w@.\-]', '_'
  [IO.File]::WriteAllText((Join-Path $Registros ('emails\' + (Get-Date).ToString('yyyy-MM-dd_HHmmss') + '_' + $safe + '.html')), $html, $utf8bom)
}

# ---- conferência do login com a lista de associados (<Registros>\associados.csv, gerada por
#      ferramentas\atualizar-associados.ps1 a partir da planilha). A lista nunca vai para o site.
function Get-Associados {
  $arq = Join-Path $Registros 'associados.csv'; $lista = @()
  # a lista só é lida de novo quando o arquivo muda (antes era lida a cada pedido e o Entrar demorava vários segundos)
  $marca = if (Test-Path $arq) { (Get-Item -LiteralPath $arq).LastWriteTimeUtc.Ticks } else { 0 }
  if ($script:CacheAssoc -and $script:CacheMarca -eq $marca) { return $script:CacheAssoc }
  if (Test-Path $arq) {
    # lê mesmo com o arquivo aberto no Excel; se não der, usa a última leitura boa
    $linhas = $null
    try {
      $fs = New-Object IO.FileStream($arq, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
      $sr = New-Object IO.StreamReader($fs, [Text.Encoding]::UTF8); $linhas = $sr.ReadToEnd() -split "`r?`n" | Where-Object { $_ }; $sr.Dispose()
      $script:UltimasLinhas = $linhas
    } catch {
      if ($script:UltimasLinhas) { $linhas = $script:UltimasLinhas; Write-Host "associados.csv aberto em outro programa; usando a última leitura." }
      else { $cp = Join-Path $env:TEMP 'aep-associados.csv'; Copy-Item $arq $cp -Force; $linhas = [IO.File]::ReadAllLines($cp, [Text.Encoding]::UTF8) }
    }
    foreach ($linha in ($linhas | Select-Object -Skip 1)) {
      $c = @($linha.Split(';') | ForEach-Object { $_.Trim('"') }); if ($c.Count -lt 6) { continue }
      $lista += [pscustomobject]@{ n = $c[0]; nome = $c[1]; email = $c[2].ToLower(); plano = $c[3]; venc = $c[4]; ativo = ($c[5] -eq 'ativo') }
    }
  }
  # usuário de demonstração do site
  $lista += [pscustomobject]@{ n = 'AEP-0123'; nome = 'Associado Demo'; email = 'associado.demo@aep.local'; plano = 'anual'; venc = '2027-03-31'; ativo = $true }
  $script:CacheAssoc = $lista; $script:CacheMarca = $marca
  $lista
}
function Save-Email($para, $nome, $assunto, $corpo){
  $enc = { param($v) [Net.WebUtility]::HtmlEncode([string]$v) }
  $html = "<!DOCTYPE html><html lang=`"pt-BR`"><head><meta charset=`"utf-8`"><title>$(& $enc $assunto)</title></head><body style=`"margin:0;background:#f4f2ec;font-family:Arial,sans-serif;color:#18211b`"><div style=`"max-width:560px;margin:24px auto;background:#fff;border-radius:14px;padding:28px`"><p style=`"margin:0 0 6px;font-size:13px;color:#5b6660`">Para: $(& $enc $para) · Assunto: $(& $enc $assunto)</p><h2 style=`"margin:10px 0 16px;color:#22481a`">AEP · Associação de Escalada do Planalto Central</h2><p style=`"font-size:16px;line-height:1.5`">Olá, $(& $enc $nome)!</p>$corpo<p style=`"font-size:14px;color:#5b6660;margin-top:24px`">Pré-visualização: este e-mail foi salvo no PC e não foi enviado.</p></div></body></html>"
  $safe = ([string]$para) -replace '[^\w@.\-]', '_'
  $envio = Send-Email $para $assunto $html
  if ($envio) { $html = $html.Replace('Pré-visualização: este e-mail foi salvo no PC e não foi enviado.', 'Cópia do e-mail ' + (& $enc $envio) + '.') }
  [IO.File]::WriteAllText((Join-Path $Registros ('emails\' + (Get-Date).ToString('yyyy-MM-dd_HHmmss') + '_' + $safe + '.html')), $html, $utf8bom)
}
# Envio real pelo Gmail, se ferramentas\configurar-email.ps1 já foi rodado (senha cifrada em <Registros>\email.json).
# Devolve a descrição do envio, ou '' se não enviou.
function Send-Email($para, $assunto, $html){
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $arq = Join-Path $Registros 'email.json'; if (-not (Test-Path $arq)) { return '' }
  try {
    $cfg = [IO.File]::ReadAllText($arq, [Text.Encoding]::UTF8) | ConvertFrom-Json
    $dest = ([string]$para).ToLower()
    if ($cfg.modoTeste -and -not (@($cfg.permitidos) -contains $dest)) { $assunto = "[TESTE p/ $dest] $assunto"; $dest = $cfg.de }
    $html = $html.Replace('Pré-visualização: este e-mail foi salvo no PC e não foi enviado.', 'E-mail automático do site da AEP.')
    Send-Smtp $cfg.de $cfg.nome (ConvertTo-SecureString $cfg.senha) $dest $assunto $html -Html
    Write-Host "E-mail enviado para $dest ($assunto)"
    return "enviado para $dest"
  } catch { Write-Host "Falha no envio do e-mail: $($_.Exception.Message)"; return '' }
}
# Regras do login (Marcelo, 09/12/2026):
#  - e-mail na lista e anuidade válida por mais de 30 dias (ou plano mensal ativo) → entra e recebe o número AEP na tela
#  - anuidade vencida ou vencendo em até 30 dias → não entra, aviso com a situação e a data
#  - e-mail fora da lista → aviso para se associar. Nenhum e-mail é enviado.
function Test-Acesso($ev){
  $email = ([string]$ev.email).Trim().ToLower()
  $R = Get-Associados | Where-Object { $_.email -and $_.email -eq $email } | Select-Object -First 1
  if (-not $R) { return @{ status = 'nao-associado' } }
  # número salvo pelo navegador: tem de ser o deste e-mail
  $m = [regex]::Match([string]$ev.aep, '^\s*(?:AEP[-\s]?)?(\d{3,6})\s*$', 'IgnoreCase')
  if ($m.Success -and ('AEP-' + $m.Groups[1].Value) -ne $R.n) { return @{ status = 'numero-errado' } }
  if ($R.plano -eq 'mensal') {
    if ($R.ativo) { return @{ status = 'ok'; aep = $R.n; venc = ''; plano = 'mensal' } }
    return @{ status = 'vencido'; venc = ''; plano = 'mensal' }
  }
  if (-not $R.venc) { return @{ status = 'sem-data' } }
  $dias = [int]([DateTime]::ParseExact($R.venc, 'yyyy-MM-dd', $null) - (Get-Date).Date).TotalDays
  if ($dias -lt 0) { return @{ status = 'vencido'; venc = $R.venc; dias = $dias; plano = 'anual' } }
  if ($dias -le 30) { return @{ status = 'vencendo'; venc = $R.venc; dias = $dias; plano = 'anual' } }
  return @{ status = 'ok'; aep = $R.n; venc = $R.venc; plano = 'anual' }
}
# Entrar v3 (Marcelo, 11/12/2026): nome, e-mail, cidade/país e data de nascimento. Cada entrada vira uma linha em
# <Registros>\acessos-site.csv e um e-mail conforme a anuidade (em dia → número AEP; vencendo/vencida → link para renovar).
# No PC o e-mail fica salvo em <Registros>\emails (o envio de verdade é o Google Apps Script, ferramentas\google-apps-script.gs).
$LinkRenovar = 'https://docs.google.com/forms/d/e/1FAIpQLSd4h1lokAIYbH77uzdewSRfDnBc67HDL4qIfmXUzHtwbqYYGQ/viewform'
function Save-AcessoSite($ev, $r){
  $sit = @{ 'ok'='Em dia'; 'vencendo'='Vencendo'; 'vencido'='Vencida'; 'sem-data'='Sem data'; 'nao-associado'='Não associado' }[[string]$r.status]
  $venc = if ($r.venc) { ([DateTime]::ParseExact($r.venc, 'yyyy-MM-dd', $null)).ToString('dd/MM/yyyy') } else { '' }
  $enviado = 'não'
  if ($r.status -in 'ok','vencendo','vencido') {
    $p = { param($t) "<p style=`"font-size:16px;line-height:1.5`">$t</p>" }
    $botao = "<p style=`"margin:18px 0`"><a href=`"$LinkRenovar`" style=`"background:#22481a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold`">Renovar a anuidade</a></p>"
    if ($r.status -eq 'ok') {
      $assunto = "Seu número AEP: $($r.aep)"
      $corpo = (& $p ('Sua anuidade está <b>em dia</b>' + $(if ($venc) { " (válida até $venc)" } else { ' (plano mensal ativo)' }) + '.')) +
        "<div style=`"font-size:28px;font-weight:bold;color:#22481a;margin:10px 0 16px`">$($r.aep)</div>" +
        (& $p 'Com o seu número AEP você abre os <b>croquis digitais</b> de todos os picos, marca cadenas e pegões e acompanha suas análises. Os croquis originais em PDF também estão liberados.')
    } elseif ($r.status -eq 'vencendo') {
      $assunto = "Sua anuidade AEP vence em $($r.dias) dia(s)"
      $corpo = (& $p "Sua anuidade vence em <b>$venc</b> ($($r.dias) dia(s)).") + (& $p 'Por enquanto você pode <b>baixar os croquis em PDF</b>. Os croquis digitais e as análises são liberados quando a anuidade é renovada.') + $botao
    } else {
      $assunto = 'Sua anuidade AEP está vencida'
      $corpo = (& $p $(if ($venc) { "Sua anuidade venceu em <b>$venc</b>." } else { 'Não encontramos uma anuidade em dia no seu cadastro.' })) + (& $p 'Por enquanto você pode <b>baixar os croquis em PDF</b>. Renove para voltar a usar os croquis digitais e as análises.') + $botao
    }
    Save-Email $ev.email $ev.nome $assunto $corpo; $enviado = 'salvo no PC'
  }
  Add-AcessoLinha $ev.nome $ev.email $ev.cidade $ev.nascimento $sit $r.plano $venc $r.aep $enviado 'Cadastro'
}
# uma linha em acessos-site.csv (a coluna Forma = Entrar (nº AEP) / Cadastro entrou em 13/12/2026: completa o cabeçalho antigo)
function Add-AcessoLinha($nome, $email, $cidade, $nasc, $sit, $plano, $venc, $aep, $enviado, $forma){
  $arq = Join-Path $Registros 'acessos-site.csv'
  if (Test-Path $arq) {
    $t = [IO.File]::ReadAllText($arq, [Text.Encoding]::UTF8); $i = $t.IndexOf("`n")
    if ($i -gt 0 -and $t.Substring(0, $i) -notmatch 'Forma') { [IO.File]::WriteAllText($arq, $t.Substring(0, $i).TrimEnd("`r") + ';"Forma"' + "`r`n" + $t.Substring($i + 1), $utf8bom) }
  }
  Add-CsvRow $arq @('Data e hora','Nome','E-mail','Cidade/País','Data de nascimento','Situação da anuidade','Plano','Vencimento','Nº AEP','E-mail','Forma') @(
    (Get-Date).ToString('dd/MM/yyyy HH:mm:ss'), $nome, $email, $cidade, $nasc, $sit, $plano, $venc, $aep, $enviado, $forma)
}
# Entrar com nome + nº AEP (13/12/2026): o número está em associados.csv; o nome precisa ter uma palavra em comum com o da lista
function Get-Palavras([string]$s){
  $n = $s.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', ''
  @($n.ToLower() -split '[^a-z]+' | Where-Object { $_.Length -ge 3 -and $_ -notmatch '^(das?|dos?|del|von)$' })
}
function Test-Entrar($ev){
  $m = [regex]::Match([string]$ev.aep, '^\s*(?:AEP[-\s]?)?(\d{3,6})\s*$', 'IgnoreCase')
  if (-not $m.Success) { return @{ status = 'numero-nao-encontrado' } }
  $n = 'AEP-' + ([int]$m.Groups[1].Value).ToString('0000')
  # (PowerShell não diferencia maiúsculas: $socio e $res precisam de nomes diferentes)
  $socio = Get-Associados | Where-Object { $_.n -eq $n } | Select-Object -First 1
  if (-not $socio -or -not $socio.email) { return @{ status = 'numero-nao-encontrado' } }
  $lista = Get-Palavras $socio.nome
  if (-not (Get-Palavras $ev.nome | Where-Object { $lista -contains $_ })) { return @{ status = 'nome-nao-confere' } }
  $res = Test-Acesso ([pscustomobject]@{ email = $socio.email })
  $res.email = $socio.email; $res.nome = $socio.nome
  $res   # Entrar não grava em acessos-site.csv (registro só no Cadastro)
}
# Acesso de 30 dias (Pix): no PC o pedido vai para <Registros>\acesso-30-dias.csv e o comprovante para <Registros>\comprovantes.
# A aprovação e o número de 30 dias são feitos pelo Google Apps Script (online).
function Save-PedidoPix($ev){
  $tipos = @{ 'image/jpeg'='.jpg'; 'image/png'='.png'; 'image/webp'='.webp'; 'application/pdf'='.pdf' }
  if (-not $ev.comprovante -or -not $tipos[[string]$ev.tipo]) { return @{ ok = $false; erro = 'comprovante' } }
  $id = 'P' + (Get-Date).ToString('yyMMdd-HHmmss')
  $dir = Join-Path $Registros 'comprovantes'; New-Item -ItemType Directory -Force $dir | Out-Null
  $arq = Join-Path $dir ($id + $tipos[[string]$ev.tipo])
  [IO.File]::WriteAllBytes($arq, [Convert]::FromBase64String([string]$ev.comprovante))
  Add-CsvRow (Join-Path $Registros 'acesso-30-dias.csv') @('ID','Pedido em','Status','Nome','E-mail','Cidade/País','Data de nascimento','Comprovante') @(
    $id, (Get-Date).ToString('dd/MM/yyyy HH:mm:ss'), 'Pendente', $ev.nome, $ev.email, $ev.cidade, $ev.nascimento, $arq)
  @{ ok = $true; id = $id }
}
. (Join-Path $root 'ferramentas\smtp.ps1')
# número real de linhas de cada croqui -> dados/contagem.json (usado nos resumos dos picos)
try { & (Join-Path $root 'ferramentas\contar-linhas.ps1') | Out-Null } catch { Write-Warning "contagem: $_" }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
Write-Host "Site AEP em http://localhost:$Port/  (Ctrl+C para parar)"
Write-Host "Registros de login em: $Registros"
try {
  while ($l.IsListening) {
    $ctx = $l.GetContext()
    # qualquer erro num pedido fica só nele: o servidor nunca cai (servidor caído = login sem conferência, sem vencimento e sem resumo)
    try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($ctx.Request.HttpMethod -eq 'POST' -and $path -eq 'api/registro') {
      try {
        $rd = New-Object IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8)
        $txt = $rd.ReadToEnd(); $rd.Close()
        if ($txt.Length -lt 4000) { Save-Registro ($txt | ConvertFrom-Json); $ctx.Response.StatusCode = 204 } else { $ctx.Response.StatusCode = 413 }
      } catch { Write-Host "Erro no registro: $_"; $ctx.Response.StatusCode = 400 }
      $ctx.Response.Close(); continue
    }
    if ($ctx.Request.HttpMethod -eq 'POST' -and $path -eq 'api/acesso') {
      try {
        $rd = New-Object IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8)
        $txt = $rd.ReadToEnd(); $rd.Close()
        $ev = $txt | ConvertFrom-Json
        if ($ev.acao -eq 'entrar') { $r = Test-Entrar $ev }
        elseif ($ev.acao -eq 'pix') { $r = Save-PedidoPix $ev }
        else {
          $r = Test-Acesso $ev
          if (-not $ev.silencioso) { try { Save-AcessoSite $ev $r } catch { Write-Host "Erro ao registrar o acesso: $_" } }
        }
        $out = [Text.Encoding]::UTF8.GetBytes(($r | ConvertTo-Json -Compress))
        $ctx.Response.ContentType = 'application/json; charset=utf-8'; $ctx.Response.OutputStream.Write($out, 0, $out.Length)
      } catch { Write-Host "Erro no acesso: $_"; $ctx.Response.StatusCode = 400 }
      $ctx.Response.Close(); continue
    }
    # só no PC: lista da planilha para testar o Entrar com outros associados (o site online não tem isso)
    if ($path -eq 'api/teste-associados') {
      try {
        $lista = Get-Associados | Where-Object { $_.email } | Sort-Object nome | ForEach-Object {
          $st = (Test-Acesso ([pscustomobject]@{ email = $_.email })).status
          [ordered]@{ nome = $_.nome; email = $_.email; plano = $_.plano; status = $st; aep = $_.n } }
        $out = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json @($lista) -Compress))
        $ctx.Response.ContentType = 'application/json; charset=utf-8'; $ctx.Response.OutputStream.Write($out, 0, $out.Length)
      } catch { Write-Host "Erro na lista de teste: $_"; $ctx.Response.StatusCode = 500 }
      try { $ctx.Response.Close() } catch {}; continue
    }
    if ($path -eq '' -or $path.EndsWith('/')) { $path += 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $path))
    if ($file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
      # o navegador pode cancelar um download no meio (troca de página, vídeo, PDF grande): isso não pode derrubar o servidor
      try {
        $fs = New-Object IO.FileStream($file, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
        $bytes = New-Object byte[] $fs.Length; [void]$fs.Read($bytes, 0, $bytes.Length); $fs.Dispose()
        $ext = [IO.Path]::GetExtension($file).ToLower()
        $ctx.Response.ContentType = $(if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' })
        $ctx.Response.ContentLength64 = $bytes.Length
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } catch { Write-Host "Envio interrompido: $path" }
    } else { $ctx.Response.StatusCode = 404 }
    try { $ctx.Response.Close() } catch {}
    } catch { Write-Host "Erro no pedido $($ctx.Request.Url): $_"; try { $ctx.Response.StatusCode = 500; $ctx.Response.Close() } catch {} }
  }
} finally { $l.Stop() }
