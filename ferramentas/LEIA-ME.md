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
3. No topo, escolha a função **instalar** e clique em **Executar**. O Google pede autorização (Drive, Planilhas, Gmail e acesso externo): aceite.
   Isso cria no Drive a pasta **1-SITE_ACCESS** com a planilha **AEP – Acessos ao site** (abas "Acessos" e "Números AEP").
   No registro de execução aparece o link da planilha e quantos associados foram lidos.
4. **Implantar › Nova implantação › App da Web**: executar como *Eu (aepescalada@gmail.com)*, quem pode acessar *Qualquer pessoa*. Clique em Implantar.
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
