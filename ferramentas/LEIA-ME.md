# Entrar no site: conferência da anuidade, e-mail automático e planilha de acessos

O formulário **Entrar** pede: Nome, E-mail, Cidade/País e Data de nascimento (dd/mm/aaaa).
O e-mail é conferido na planilha **Controle de Associados** (abas Anual e Mensal):

| Situação | O que a pessoa recebe por e-mail | O que ela pode usar no site |
|---|---|---|
| Em dia (vence em mais de 30 dias, ou Mensal ATIVO) | o número AEP (ex.: AEP-0123) | croquis digitais, análises e PDFs |
| Vencendo (faltam 0 a 30 dias) | link para renovar | só os croquis em PDF |
| Vencida | link para renovar | só os croquis em PDF |
| Fora da lista | nenhum e-mail (a tela mostra como se associar) | só os croquis em PDF |

## Entrar online (conta aepescalada@gmail.com) – uma vez só, uns 5 minutos

1. Entre em https://script.google.com com a conta **aepescalada@gmail.com** e clique em **Novo projeto**. Dê o nome "AEP – Entrar".
2. Apague o conteúdo e cole todo o arquivo `ferramentas/google-apps-script.gs`. Salve.
3. Na barra logo acima do código há **▶ Executar**, **Depurar** e, à direita deles, uma lista com o nome de uma função (aparece `doPost`). Abra essa lista, escolha **instalar** e clique em **▶ Executar**.
   O Google pede autorização: **Revisar permissões** › escolha aepescalada@gmail.com › na tela "O Google não verificou este app" clique em **Avançado** › **Acessar AEP – Entrar (não seguro)** › **Permitir**. (O aviso aparece porque o script é seu e não foi publicado; é normal.)
   Isso cria no Drive a pasta **1-SITE_ACCESS** com a planilha **AEP – Acessos ao site** (abas "Acessos" e "Números AEP").
   No registro de execução aparece o link da planilha e quantos associados foram lidos.
4. Botão azul **Implantar** (canto superior direito) › **Nova implantação** › engrenagem ao lado de "Selecionar tipo" › **App da Web**: executar como *Eu (aepescalada@gmail.com)*, quem pode acessar *Qualquer pessoa*. Clique em Implantar.
5. Copie a URL do app da Web (termina em `/exec`) e cole em `assets/js/data.js` → `config: { … acessoUrl: 'https://script.google.com/macros/s/…/exec' }`.
6. Quando o site estiver no ar, preencha `SITE_URL` no script (o e-mail de quem está em dia ganha um botão "Abrir o site da AEP") e faça **Implantar › Gerenciar implantações › Editar › Nova versão**.

Observações:
- A conta aepescalada@gmail.com precisa conseguir abrir a planilha Controle de Associados (hoje ela está compartilhada por link, o que basta).
- O número AEP de cada associado é criado na primeira entrada e fica fixo na aba "Números AEP" (começa em AEP-0124; AEP-0123 é o usuário de demonstração).
- Cada pessoa recebe no máximo um e-mail por situação a cada 24 h, e o script para em 80 e-mails por dia (o Gmail gratuito permite 100).
- O link de renovação é o formulário de associação (`LINK_RENOVAR` no início do script). Troque ali se houver outro.
- Com `acessoUrl` preenchido, até o site aberto no PC usa o script e envia e-mails de verdade.

## No PC (teste) – já funciona

Abra o site pelo atalho **Abrir site AEP** (liga o `serve.ps1`). Com `acessoUrl` vazio, o servidor local faz a conferência:
- cada entrada vira uma linha em **`5_CLIMB\AEP - Registros\acessos-site.csv`** (abre no Excel);
- o e-mail que seria enviado fica salvo em `AEP - Registros\emails\` (um .html por pessoa);
- a lista usada é `AEP - Registros\associados.csv`, gerada por `ferramentas\atualizar-associados.ps1` a partir da planilha.
Na página Entrar aparece "Testar com alguém da planilha" (só no PC). Lembre de apagar as linhas de teste depois.

## Para uma versão definitiva

O Entrar ainda não confirma que o e-mail é da pessoa: quem souber o e-mail de um associado em dia abre os croquis digitais. O próximo passo seria pedir o número AEP recebido por e-mail nas entradas seguintes, ou usar um serviço de login como **Supabase** ou **Firebase Authentication** (login por link enviado ao e-mail).

## Notícias (3 últimas publicações do Instagram @aepescalada)

A página **Notícias** (`noticias/index.html`) pede as publicações ao mesmo Apps Script (`acessoUrl + ?noticias=1`).
O Instagram não deixa sites lerem o perfil direto, então o script usa um feed JSON do **Behold** (behold.so, plano grátis):

1. Em https://behold.so crie uma conta grátis e conecte o Instagram **@aepescalada** (login do Instagram). Se pedir, mude a conta para *Profissional* no app do Instagram (Configurações › Tipo de conta; é grátis).
2. Crie um feed do tipo **JSON** e copie o endereço dele (algo como `https://feeds.behold.so/…`).
3. Cole esse endereço em `FEED_INSTAGRAM` no script do Apps Script e salve.
4. **Implantar › Gerenciar implantações** › lápis (Editar) › Versão: **Nova versão** › Implantar. A URL `/exec` continua a mesma.

O script busca o feed no máximo a cada 3 horas e guarda a última leitura boa, então o limite de visualizações do plano grátis do Behold (1.200 por mês) nunca é atingido. O plano grátis atualiza o feed uma vez por dia.
## Contribuições aos croquis (associados em dia)

Associados com a anuidade em dia mandam sugestões pelo site:
- **Perfil › Contribuições ao croqui** (página própria, `conta/contribuicoes.html`): *Adicionar Boulder* (só PEP Boulders e Serra do Pouso Alto; bloco da lista ou novo, coordenadas opcionais), *Adicionar Via* (croquis de esportiva; setor da lista ou novo, costuras + chapas no top) e *Atualização* (busca qualquer via ou boulder e envia graduação, nome, foto ou comentário). A foto pode ter a linha desenhada no site ou já vir desenhada de outro aplicativo.
- **Croqui digital**: botão *Sugerir atualização* em cada linha (graduação, nome e comentário).

Cada envio vira uma linha na planilha **AEP – Contribuições aos croquis** (pasta 1-SITE_ACCESS do Drive de aepescalada@gmail.com), com Status **Pendente**. As fotos ficam na subpasta *Contribuições – fotos*. Limite: 10 envios por pessoa por dia.

**Para revisar:** abra a planilha, veja a foto pelo link "Ver foto", corrija se precisar as colunas de texto (Bloco / setor dos novos, Nome, Graduação, Proteções, Coordenadas, Comentário, Vídeo), e mude o Status para **Aprovado** ou **Recusado**. Em até 10 minutos o croqui digital passa a mostrar o que foi aprovado (a foto aprovada vira pública por link nesse momento). Para tirar do ar, volte o Status para Pendente ou Recusado. Não edite a última coluna (escondida), que guarda os dados técnicos.

**Para ligar** (uma vez): cole o `google-apps-script.gs` atualizado no projeto do Apps Script, salve, rode `instalar` uma vez (cria a planilha) e publique uma **nova versão** em Implantar › Gerenciar implantações. O endereço /exec continua o mesmo.

Observação técnica: o site não altera os arquivos croqui.json; o `assets/js/contrib.js` junta as aprovadas ao croqui quando a página abre. Se um croqui for gerado de novo (live.html), mantenha a linha `<script src="../../assets/js/data.js"></script><script src="../../assets/js/contrib.js"></script>` logo depois do croqui-guard.js.
## Entrar com nº AEP + Cadastro + Acesso de 30 dias (Pix) – 13/12/2026

O Entrar agora tem duas abas:
- **Entrar**: nome + nº AEP. O script procura o número na aba "Números AEP" e confere se o nome tem uma palavra em comum com o do cadastro. Em dia → croquis digitais; vencendo/vencida → só PDFs (e o link para renovar).
- **Cadastro**: nome, e-mail, cidade/país, nascimento (o fluxo de antes). Associado em dia recebe o número por e-mail; quem não está na lista entra só com os PDFs.
- Só o **Cadastro** grava na aba "Acessos" (coluna **Forma** = "Cadastro"); o Entrar não gera registro.
- Script novo implantado em 14/12/2026: o Entrar funciona em qualquer aparelho. (Se o Google não achar o número, o site ainda tenta pelo cadastro guardado neste navegador.)

Acesso de 30 dias (página Taxas, R$ 60,00 no Pix): a pessoa paga e envia o comprovante pelo site → linha **Pendente** na aba
"Acesso 30 dias" da planilha "AEP – Acessos ao site" + e-mail de aviso para aepescalada@gmail.com. Conferiu o Pix no extrato?
Mude o Status para **Aprovado**: o script cria o número AEP, marca 30 dias (Início / Válido até) e manda o número por e-mail.
Comprovantes ficam na pasta "1-SITE_ACCESS/Acesso 30 dias – comprovantes".

Para ativar (uma vez):
1. Abra o projeto do Apps Script, apague o código e cole o novo `ferramentas/google-apps-script.gs`. Salve.
2. Escolha a função **instalar** e clique em **Executar**. Autorize (agora pede também "gatilhos"). Isso cria a aba "Acesso 30 dias" e o gatilho de aprovação.
3. **Implantar › Gerenciar implantações › lápis › Versão: Nova versão › Implantar** (a URL continua a mesma).
4. Em `assets/js/data.js`, preencha `pix: { chave: '...', nome: '...', cidade: '...' }` com a chave Pix da AEP (como aparece no banco).

## App instalável e croquis offline – 14/12/2026
- Arquivos: `manifest.json`, `sw.js` (raiz do site), `assets/js/offline.js`, `conta/offline.html`, ícones em `assets/img/app/`.
- Só funciona em **https** (GitHub Pages já é) ou em **localhost**. No PC, teste no **Chrome/Edge** (o navegador embutido do Claude não aceita service worker).
- Como testar no PC: abra `http://localhost:8080`, entre como associado em dia, abra um pico › **⬇ Baixar offline** num setor. Depois F12 › aba **Network** › marque **Offline** (ou aba Application › Service workers › Offline) e recarregue: o menu da conta mostra **Offline**, a página inicial abre direto em Minha conta › Offline e o croqui baixado abre normalmente.
- Mudou um croqui.json/mapa.json? Nada a fazer: com internet, o app confere de 6 em 6 horas e atualiza sozinho as cópias baixadas.
- Mudou a lista de páginas do site? Suba `VERSAO` em `sw.js` (ex.: 'v2') para renovar a cópia guardada.
- **Ativo desde 14/12/2026:** contagem de aparelhos por número AEP (aba "Aparelhos", aviso quando passa de 3 celulares em 30 dias), função `registrarAparelho`.

## Análises com dados reais (cadenas, pegões e associados) – 14/12/2026
A página **AEP › Análises** agora mostra os dados reais de todos, e não mais os números de exemplo:
- **Associados ativos / perto de expirar / vencidos**: contados direto da planilha *Controle de Associados* (abas Anual e Mensal). Ativo = anuidade vence em mais de 30 dias ou Mensal ATIVO.
- **Não associados, cidade e idade**: de quem se cadastrou no site (aba *Acessos* da planilha "AEP – Acessos ao site").
- **Cadenas e pegões**: cada vez que um associado marca, troca ou desmarca uma linha no croqui digital, o site manda isso para o script em 2 segundos. Sem sinal, fica guardado no celular e sai sozinho quando a internet volta. As marcações antigas que já estavam no celular sobem todas na primeira vez que o associado abrir o site depois desta versão.
- Tudo fica na aba nova **Marcações** (criada sozinha): uma linha por associado + croqui + linha (Nº AEP, Croqui, Linha, Tipo, Data). Desmarcar deixa o Tipo vazio. A página mostra só totais; o nº AEP de ninguém aparece.

**Para ligar** (uma vez, uns 3 minutos, na conta aepescalada@gmail.com, de preferência numa janela InPrivate só com essa conta):
1. Abra o projeto do Apps Script, apague todo o código e cole o `ferramentas/google-apps-script.gs` atualizado. Salve (Ctrl+S).
2. **Implantar › Gerenciar implantações › lápis (Editar) › Versão: Nova versão › Implantar**. A URL /exec continua a mesma, o site não muda.
3. Teste: abra a URL /exec terminada em `?analises=1`. A primeira vez pode levar até 1 minuto (lê a planilha de associados); deve aparecer um texto começando com `{"ok":true`.
Não precisa rodar `instalar` de novo.

**Atualização 14/12/2026 (noite):** depois de colar o script e publicar a nova versão, escolha a função `instalar` no menu do editor e clique **Executar** uma vez. Ela cria o gatilho `atualizarAnalises` (a cada 10 min), que deixa os totais prontos: a página Análises abre em 1 a 2 segundos em vez de até 1 minuto.

**Atualização 15/12/2026:** cada aparelho (site no PC, app no celular) agora também BAIXA as marcações do próprio associado (POST `acao:'minhas'`), então app e site mostram as mesmas cadenas e pegões. Cole o script e publique uma **Nova versão** (não precisa rodar `instalar`).

## AEP – Acessos ao app e AEP – Marcações (15/12/2026, v2)
- **AEP – Acessos ao app** (pasta 1-SITE_ACCESS, criada sozinha): só o **Cadastro** e o **Entrar** feitos dentro do app instalado (não cada abertura). Mesmas colunas da "AEP – Acessos ao site" + Sistema e Aparelho. Cadastro feito no navegador continua indo para a "AEP – Acessos ao site". A página Análises soma as duas.
- **E-mails automáticos** (já funcionavam, sem mudança): Cadastro de associado em dia → e-mail de aepescalada@gmail.com com o número AEP (sequencial, a partir de AEP-0124; o mesmo número para sempre). Vencendo ou vencida → a tela do Cadastro mostra a situação com o botão "Renovar a anuidade", a pessoa continua logada (PDFs) e recebe também um e-mail com o link de renovação. Não associado → sem e-mail.
- **AEP – Marcações** (pasta 1-SITE_ACCESS, criada sozinha): uma **aba por croqui** + aba "Croquis" (índice). Cada aba: Nº AEP, Nº e nome da linha, Bloco / setor, Grau, Tipo (Cadena/Pegão; desmarcar apaga a linha, sem histórico), Data, Atualizado em. As abas são protegidas: aparece um aviso antes de qualquer edição à mão (só o script grava). Para mostrar a alguém, compartilhe como **Leitor**. Na primeira vez, as marcações da aba antiga "Marcações" (na planilha de acessos) são copiadas e a aba antiga é renomeada. Cada aparelho reenvia uma vez suas marcações com nome e grau.

**Para ligar:** cole o script, salve, rode **instalar** uma vez (cria as duas planilhas e copia as marcações) e publique uma **Nova versão** (Implantar › Gerenciar implantações › lápis).
## Pastas no Drive: 1-WEBSITE (15/12/2026)
1-WEBSITE / **1.1 ACESSO** (AEP - Acesso ao site, AEP - Acesso ao app, pasta de comprovantes do acesso de 30 dias) / **1.2 CONTRIBUICAO** (AEP - Contribuições aos Croquis, pasta de fotos) / **1.3 LOG MARCAÇÕES** (AEP - Marcações). Feito pela função `organizarPastas` (rodar uma vez no editor). O script guarda o ID de cada pasta e planilha, então depois disso dá para renomear ou mover sem quebrar nada.

## Associados sem e-mail na planilha (15/12/2026)
Quem está no Controle de Associados **sem e-mail** (ex.: Jade Rocha Nobre) é achado no Cadastro pelo **nome completo** (sem acento/maiúscula; todas as palavras iguais). O e-mail digitado fica ligado a essa pessoa (propriedade "vinculos" do script) e daí em diante vale como se estivesse na planilha: número AEP, e-mail automático, Entrar, contribuições, Análises. Cada pessoa da planilha só se liga a **um** e-mail. Solução definitiva: preencher o e-mail dela na planilha (o da planilha sempre vale primeiro).
Depois de implantar, rode **revisarNaoAssociados** uma vez: corrige as linhas "Não associado" das planilhas de acesso que agora batem pelo nome, cria o número AEP e manda o e-mail automático.

## Posição das contribuições novas (15/12/2026)
Duas colunas opcionais na planilha de contribuições (o formulário Via também tem esses dois campos):
- **Nº no croqui**: número da via (ex.: 11 ou 11a). Sozinho, a via nova entra com esse número, antes da primeira via de número maior.
- **Parte nº**: junto com o Nº, diz qual parte (1, 2, 3…) ela é da via que tem esse número. Ex.: Sagatinha = Nº 11, Parte 1 → "Primeira parte de Sagat", logo antes de Sagat; se Sagat tiver linha desenhada, ela aparece dividida em partes coloridas.
Vazias = a via nova vai para o fim da lista. A mudança aparece em até 10 minutos.