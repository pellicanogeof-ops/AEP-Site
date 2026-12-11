# Site da AEP – Associação de Escalada do Planalto Central

Site estático (HTML, CSS e JavaScript puros, sem build). Funciona no GitHub Pages e em qualquer outra hospedagem estática (Netlify, Vercel, Cloudflare Pages, servidor próprio), porque todos os links são relativos.

## Ver no computador

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

Depois abra http://localhost:8080. (Abrir o `index.html` direto com duplo clique não carrega os croquis, porque o navegador bloqueia a leitura do `croqui.json` em `file://`.)

## Publicar no GitHub Pages

1. Crie um repositório (ex.: `aep-site`) e envie o conteúdo desta pasta para a branch `main`.
2. No GitHub: **Settings › Pages › Build and deployment › Deploy from a branch**, escolha `main` e a pasta `/ (root)`.
3. O site fica em `https://<seu-usuario>.github.io/aep-site/`.

Para mudar de hospedagem depois, basta copiar a pasta inteira. Um domínio próprio (ex.: `aep.org.br`) pode ser apontado tanto para o GitHub Pages quanto para outra hospedagem.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `index.html` | Página inicial |
| `aep/` | Conheça a AEP, Estatuto, Código de Ética, FAQ |
| `associado/` | Como ser Associado, Taxas, FAQ |
| `picos/acesso/`, `picos/croquis/` | Orientações e Acesso (com mapa) e Croquis de cada pico: pep-boulders, pep-trespicos, macaco, belquior, vico, fercal |
| `picos/analises/` | Associados x não associados e cadenas por pico |
| `conta/` | Login, Perfil, Minhas análises |
| `croquis/<setor>/` | Croqui digital: `live.html`, `croqui.json`, `img/` (Belchior e Fercal também têm `mapa.json` com a posição de cada via no mapa). PDFs originais em `croquis/pdf/` |
| `assets/js/data.js` | **Dados dos picos e setores**: edite aqui textos de acesso, coordenadas e a lista de croquis |
| `assets/css/style.css` | Cores e estilo (verde do logo) |

Croquis atuais: PEP (Setor Jurássico, Casa de Cobra / Florestinha, Saci, Cinematográfico) e Macaco (Morro do Macaco).

## Login e análises (importante)

O login desta versão é **só uma pré-visualização**: não há senha nem servidor, e tudo fica salvo no `localStorage` do navegador.

- Sem login: todo o site, menos os croquis.
- Login com e-mail: croquis em **PDF** (baixar).
- Login com número AEP: croquis em PDF e **digitais**; as marcações (cadena / pegão) ficam separadas por usuário e alimentam *Minhas análises* e *Picos › Análises*.

Como o GitHub Pages só serve arquivos, o bloqueio dos croquis aqui é feito no navegador e pode ser contornado. Para valer de verdade (contas reais, validação do número AEP, análises com os dados de todos), o próximo passo é ligar um serviço de autenticação e banco de dados, por exemplo Supabase ou Firebase. O site continua estático; só os arquivos `assets/js/site.js` (objeto `Auth` e `Sends`) e `assets/js/croqui-guard.js` mudam.

Os números de *Picos › Análises* incluem **dados de exemplo** (`AEP_DATA.exemplo` em `data.js`), que podem ser desligados na própria página.
