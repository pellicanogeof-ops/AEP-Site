# Envio de e-mail pelo Gmail (smtp.gmail.com:587 + STARTTLS + TLS 1.2), sem depender do Net.Mail.SmtpClient,
# que no Windows PowerShell 5.1 fecha a conexão com o Gmail. Usado por serve.ps1 e configurar-email.ps1.
function Send-Smtp([string]$de, [string]$nomeDe, [Security.SecureString]$senha, [string]$para, [string]$assunto, [string]$corpo, [switch]$Html) {
  $pw = (New-Object Management.Automation.PSCredential('x', $senha)).GetNetworkCredential().Password
  $tcp = New-Object Net.Sockets.TcpClient('smtp.gmail.com', 587)
  try {
    $tcp.ReceiveTimeout = 20000; $tcp.SendTimeout = 20000
    $net = $tcp.GetStream()
    $script:rd = New-Object IO.StreamReader($net); $script:wr = New-Object IO.StreamWriter($net); $wr.NewLine = "`r`n"; $wr.AutoFlush = $true
    function Read-Resp([string]$ok) { do { $l = $rd.ReadLine(); if ($null -eq $l) { throw 'O Gmail fechou a conexão.' } } while ($l -match '^\d{3}-'); if ($l -notmatch "^$ok") { throw "Gmail: $l" }; $l }
    function Send-Cmd([string]$c, [string]$ok) { $wr.WriteLine($c); Read-Resp $ok }
    [void](Read-Resp '220')
    [void](Send-Cmd 'EHLO aep-site' '250')
    [void](Send-Cmd 'STARTTLS' '220')
    $ssl = New-Object Net.Security.SslStream($net)
    $ssl.AuthenticateAsClient('smtp.gmail.com', $null, [Security.Authentication.SslProtocols]::Tls12, $true)
    $script:rd = New-Object IO.StreamReader($ssl); $script:wr = New-Object IO.StreamWriter($ssl); $wr.NewLine = "`r`n"; $wr.AutoFlush = $true
    [void](Send-Cmd 'EHLO aep-site' '250')
    $auth = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("`0$de`0$pw")); $pw = $null
    try { [void](Send-Cmd "AUTH PLAIN $auth" '235') } catch { throw 'O Gmail recusou a senha de app (confira os 16 caracteres).' }
    [void](Send-Cmd "MAIL FROM:<$de>" '250')
    [void](Send-Cmd "RCPT TO:<$para>" '25')
    [void](Send-Cmd 'DATA' '354')
    $b64 = { param($s) [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($s)) }
    $body = & $b64 $corpo
    $lines = @(
      "From: =?UTF-8?B?$(& $b64 $nomeDe)?= <$de>", "To: <$para>", "Subject: =?UTF-8?B?$(& $b64 $assunto)?=",
      "Date: $((Get-Date).ToUniversalTime().ToString('ddd, dd MMM yyyy HH:mm:ss', [Globalization.CultureInfo]::InvariantCulture)) +0000",
      "Message-ID: <$([guid]::NewGuid().ToString('N'))@aep-site>", 'MIME-Version: 1.0',
      "Content-Type: text/$(if ($Html) { 'html' } else { 'plain' }); charset=UTF-8", 'Content-Transfer-Encoding: base64', '')
    $lines += ($body -split '(.{76})' | Where-Object { $_ })
    foreach ($l in $lines) { $wr.WriteLine($l) }
    [void](Send-Cmd '.' '250')
    $wr.WriteLine('QUIT')
  } finally { $tcp.Close() }
}
