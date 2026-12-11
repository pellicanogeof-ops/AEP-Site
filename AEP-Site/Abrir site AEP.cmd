@echo off
rem Abre o site da AEP no PC. Liga o servidor local (serve.ps1) se ele estiver desligado
rem e o religa sozinho se ele parar. Sem o servidor, o Entrar nao confere a lista de associados,
rem o perfil fica sem o vencimento da anuidade e "Conheca a AEP" fica sem o numero de associados.
powershell -NoProfile -Command "try{$c=New-Object Net.Sockets.TcpClient;$c.Connect('127.0.0.1',8080);$c.Close();exit 0}catch{exit 1}"
if errorlevel 1 (
  start "Servidor do site AEP (nao feche)" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "while($true){ & '%~dp0serve.ps1'; Write-Host 'O servidor parou; religando em 2 s...'; Start-Sleep 2 }"
  powershell -NoProfile -Command "for($i=0;$i -lt 30;$i++){try{$c=New-Object Net.Sockets.TcpClient;$c.Connect('127.0.0.1',8080);$c.Close();break}catch{Start-Sleep -Milliseconds 500}}"
)
start "" "http://localhost:8080/"
