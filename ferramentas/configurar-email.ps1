# Configura o envio real dos e-mails do site (login, número AEP, renovação, convite) por uma conta Gmail.
# Uso:  powershell -ExecutionPolicy Bypass -File .\ferramentas\configurar-email.ps1
#
# Precisa de uma "senha de app" do Google (não é a senha normal da conta):
#   1. Ative a verificação em duas etapas da conta Gmail.
#   2. Abra https://myaccount.google.com/apppasswords, crie uma senha com o nome "Site AEP" e copie os 16 caracteres.
#   3. Rode este script e cole a senha quando ele pedir.
#
# A senha fica cifrada (Windows DPAPI: só este usuário, neste PC, consegue ler) no arquivo
#   AEP - Registros\email.json   ← fora da pasta do site, não vai para o GitHub.
#
# Modo teste (padrão): os e-mails só saem para os endereços da lista "permitidos". Um e-mail para qualquer
# outra pessoa vai para o próprio remetente, com o destinatário original no assunto. Assim nenhum associado
# recebe e-mail de teste. Para desligar, rode de novo e responda N.
param([string]$Registros = '')
$site = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
if (-not $Registros) { $Registros = Join-Path (Split-Path -Parent $site) 'AEP - Registros' }
New-Item -ItemType Directory -Force $Registros | Out-Null
$arq = Join-Path $Registros 'email.json'

$de = Read-Host 'Conta Gmail que envia os e-mails [pelliscan21@gmail.com]'
if (-not $de) { $de = 'pelliscan21@gmail.com' }
$sec = Read-Host 'Senha de app do Google (16 letras; não aparece na tela)' -AsSecureString
# o Google mostra a senha em blocos ("abcd efgh ijkl mnop"): tira os espaços
$plain = (New-Object Management.Automation.PSCredential('x', $sec)).GetNetworkCredential().Password -replace '\s', ''
$sec = ConvertTo-SecureString $plain -AsPlainText -Force; $plain = $null
if ((New-Object Management.Automation.PSCredential('x', $sec)).GetNetworkCredential().Password.Length -ne 16) { Write-Host 'Atenção: a senha de app do Google tem 16 letras.' -ForegroundColor Yellow }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$teste = Read-Host 'Modo teste: só enviar para endereços permitidos? [S/n]'
$modo = -not ($teste -match '^[nN]')
$perm = @($de)
if ($modo) {
  $extra = Read-Host 'Outros e-mails que podem receber no teste (separados por vírgula, ou Enter)'
  if ($extra) { $perm += @($extra.Split(',') | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ }) }
}
$cfg = [ordered]@{ de = $de.Trim().ToLower(); nome = 'AEP · Associação de Escalada do Planalto Central'; senha = (ConvertFrom-SecureString $sec)
                  modoTeste = $modo; permitidos = $perm }
[IO.File]::WriteAllText($arq, ($cfg | ConvertTo-Json), (New-Object Text.UTF8Encoding $false))

# e-mail de teste para o próprio remetente
. (Join-Path $PSScriptRoot 'smtp.ps1')
try {
  Send-Smtp $cfg.de $cfg.nome $sec $cfg.de 'Site AEP: envio de e-mail configurado' 'Funcionou! O site AEP vai enviar os e-mails por esta conta.'
  Write-Host "OK: e-mail de teste enviado para $($cfg.de). Avise o Claude para reiniciar o site." -ForegroundColor Green
} catch {
  Write-Host "Não consegui enviar: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host 'Confira a senha de app (não use a senha normal da conta) e rode o script de novo.'
}