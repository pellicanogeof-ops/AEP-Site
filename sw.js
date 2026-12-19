/* AEP – service worker (app instalável + croquis offline). Pedido do Marcelo, 14/12/2026.
   - Guarda o "esqueleto" do site (páginas, CSS, JS, logo) para abrir sem sinal.
   - Com internet tudo vem da rede, como sempre (as fotos originais ficam com a qualidade cheia).
     Só quando a rede falha, ou demora mais de 4 s (sinal fraco no pico), usa a cópia guardada.
   - Os croquis baixados ("Baixar offline") ficam em caches próprios, aep-croqui-<setor>, gravados pela página
     (assets/js/offline.js), com as fotos em ~2000 px comprimidas. "Remover offline" apaga o cache do setor.
   - Página sem cópia e sem rede → Minha conta › Offline (conta/offline.html).
   Ao mudar a lista abaixo, suba o número de VERSAO. */
const VERSAO = 'v41';
const SHELL = 'aep-shell-' + VERSAO, CDN = 'aep-cdn';
const BASE = new URL('./', self.location).href;
const TEMPO = 4000;
const LISTA = [
  'index.html', 'manifest.json',
  'aep/index.html', 'aep/estatuto.html', 'aep/codigo-de-etica.html', 'aep/faq.html',
  'associado/index.html', 'associado/taxas.html', 'associado/faq.html',
  'escalada/indoor.html', 'escalada/competicao.html',
  'conta/login.html', 'conta/perfil.html', 'conta/analises.html', 'conta/contribuicoes.html', 'conta/offline.html',
  'noticias/index.html', 'picos/index.html', 'picos/analises/index.html', 'picos/analises/censo-2026.html',
  ...['pep-boulders', 'pep-trespicos', 'macaco', 'cidadedepedra', 'belquior', 'baleia', 'pousoalto', 'fercal', 'vico'].flatMap(a => ['picos/acesso/' + a + '.html', 'picos/croquis/' + a + '.html']),
  'assets/css/style.css', 'assets/css/picos.css',
  ...['data', 'site', 'charts', 'contrib', 'croqui-guard', 'export', 'picos-mapa', 'setores-mapa', 'offline', 'marcas', 'grau-grafico'].map(n => 'assets/js/' + n + '.js'),
  'assets/img/logo.png', 'assets/img/montanhas.svg', 'assets/img/app/icon-192.png', 'assets/img/app/apple-touch-icon.png',
  'dados/associados-resumo.json', 'dados/contagem.json', 'dados/censo-2026.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.allSettled(LISTA.map(u =>
    fetch(BASE + u, { cache: 'reload' }).then(r => r.ok ? c.put(BASE + u, r) : null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('aep-shell-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* chave sem "?v=…": evita uma cópia por endereço com data */
const semBusca = u => { const x = new URL(u); return x.origin + x.pathname };
const daCache = req => caches.match(req, { ignoreSearch: true, ignoreVary: true });

function redePrimeiro(req, guardarEm, navegacao){
  return new Promise(resolve => {
    let pronto = false;
    const fim = r => { if(!pronto){ pronto = true; resolve(r) } };
    const reserva = async () => (await daCache(req)) || (navegacao ? await caches.match(BASE + 'conta/offline.html') : null);
    /* sinal fraco: depois de 4 s, se houver cópia, mostra a cópia (a rede continua e atualiza a cópia) */
    const t = setTimeout(async () => { const c = await daCache(req); if(c) fim(c) }, TEMPO);
    fetch(req).then(async r => {
      clearTimeout(t);
      if(guardarEm && r.ok && (r.type === 'basic' || r.type === 'cors')){
        const cp = r.clone(); caches.open(guardarEm).then(c => c.put(semBusca(req.url), cp)).catch(() => {});
      }
      if(r.status >= 500){ const c = await daCache(req); if(c) return fim(c) }
      fim(r);
    }).catch(async () => { clearTimeout(t); fim((await reserva()) || Response.error()) });
  });
}
async function cacheDepois(req){
  const c = await caches.match(req); if(c) return c;
  const r = await fetch(req);
  if(r.ok || r.type === 'opaque'){ const cp = r.clone(); caches.open(CDN).then(x => x.put(req, cp)).catch(() => {}) }
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if(url.origin === self.location.origin){
    if(!url.href.startsWith(BASE)) return;
    const rel = url.href.slice(BASE.length).split(/[?#]/)[0];
    if(/^(api\/|croquis\/pdf\/)/.test(rel) || /\.(pdf|mp4)$/i.test(rel)) return;
    /* croquis: nunca guarda sozinho (só o "Baixar offline" grava), mas usa a cópia baixada sem sinal */
    const croqui = /^croquis\//.test(rel);
    e.respondWith(redePrimeiro(req, croqui ? null : SHELL, req.mode === 'navigate'));
    return;
  }
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)){ e.respondWith(cacheDepois(req)); return }
  if(/^(cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net)$/.test(url.hostname)) e.respondWith(redePrimeiro(req, CDN, false));
});
