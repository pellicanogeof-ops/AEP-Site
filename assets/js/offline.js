/* AEP – app instalável e croquis offline (Marcelo, 14/12/2026). Carregado por site.js e por croqui-guard.js em todas as páginas.
   - Liga o app: manifest, ícones e o service worker (sw.js na raiz do site).
   - "Baixar offline" / "Remover offline": grava live.html, croqui.json, mapa.json e as fotos (≈2000 px, JPEG comprimido) de um setor
     no cache "aep-croqui-<setor>". Sem limite de quantidade: só o espaço do celular limita.
   - Cada cópia guarda a "versão" (resumo do conteúdo do croqui.json + mapa.json). Com internet, o app confere de 6 em 6 horas e
     atualiza sozinho as cópias de croquis que mudaram. Não é preciso numerar nada à mão.
   - Fila de contribuições (IndexedDB "aep", store "fila"): o que foi enviado sem sinal fica "Pendente" e vai sozinho quando a internet volta
     (ao abrir o app ou no evento "online": o iPhone não tem envio em segundo plano).
   - Minha conta › Offline aparece só sem sinal; sem sinal, o app abre direto nessa área (conta/offline.html).
   window.AEP_OFF = { baixar, remover, lista, montar, fila, liberado, instalar, ... } */
(function(){
'use strict';
if(window.AEP_OFF) return;
const me = document.currentScript;
const ROOT = (me && me.src || '').replace(/assets\/js\/offline\.js.*$/, '') || new URL(document.body.dataset.root || './', location.href).href;
const D = () => window.AEP_DATA || {};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0') };
const fData = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit', year:'numeric'}) };
const fMB = b => (b/1048576 >= 10 ? Math.round(b/1048576) : (b/1048576).toFixed(1).replace('.', ',')) + ' MB';
const sessao = () => { try{ const e = localStorage.getItem('aep:session'); return e ? (JSON.parse(localStorage.getItem('aep:users') || '{}'))[e] || null : null }catch(x){ return null } };
const seguro = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const suporta = seguro && 'serviceWorker' in navigator && 'caches' in window;
const MSG_CHEIO = 'Sem espaço, remova um croqui para baixar outro.';

/* ---------------- 1. app instalável ---------------- */
function cabeca(){
  const h = document.head, tem = s => h.querySelector(s);
  const add = (tag, at) => { const e = document.createElement(tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); h.appendChild(e) };
  if(!tem('link[rel=manifest]')) add('link', {rel:'manifest', href:ROOT + 'manifest.json'});
  if(!tem('meta[name=theme-color]')) add('meta', {name:'theme-color', content:'#22481a'});
  if(!tem('link[rel=apple-touch-icon]')) add('link', {rel:'apple-touch-icon', href:ROOT + 'assets/img/app/apple-touch-icon.png'});
  if(!tem('meta[name=apple-mobile-web-app-capable]')){ add('meta', {name:'apple-mobile-web-app-capable', content:'yes'}); add('meta', {name:'mobile-web-app-capable', content:'yes'}) }
  if(!tem('meta[name=apple-mobile-web-app-title]')) add('meta', {name:'apple-mobile-web-app-title', content:'AEP'});
}
cabeca();
if(suporta) navigator.serviceWorker.register(ROOT + 'sw.js').catch(e => console.warn('Service worker não registrado', e));

const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let pedido = null;
const PAGINA_APP = !!document.querySelector('script[src*="croqui-guard.js"]') || !!document.body.dataset.kind || /conta\/offline\.html$/.test(location.pathname);
addEventListener('beforeinstallprompt', e => {
  /* nas páginas de pico/croqui o próprio site mostra o convite; nas outras, o Chrome mostra o dele */
  if(PAGINA_APP){ e.preventDefault(); pedido = e; banner() }
});
addEventListener('appinstalled', () => { pedido = null; document.querySelectorAll('.off-ban').forEach(b => b.remove()) });
async function instalar(){
  if(!pedido) return false;
  pedido.prompt(); const r = await pedido.userChoice.catch(() => null); pedido = null;
  return !!(r && r.outcome === 'accepted');
}
const TXT_IOS = 'No iPhone: abra o site no <b>Safari</b>, toque em <b>Compartilhar</b> <span class="off-ico" aria-hidden="true">⬆︎</span> e depois em <b>Adicionar à Tela de Início</b>.';
/* convite no rodapé (associados, páginas de pico e croqui). "Agora não" esconde por 30 dias */
function banner(){
  const u = sessao();
  if(!PAGINA_APP || instalado() || !u || !u.aep || document.querySelector('.off-ban')) return;
  if(Date.now() - (+localStorage.getItem('aep:instalar:nao') || 0) < 30*864e5) return;
  if(!pedido && !ios) return;
  const b = document.createElement('div'); b.className = 'off-ban'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Instalar o app AEP');
  b.innerHTML = `<img src="${ROOT}assets/img/app/icon-192.png" alt=""><div><b>Instale o app AEP</b><span>${pedido ? 'Os croquis que você baixar abrem mesmo sem sinal no pico.' : TXT_IOS + ' Assim os croquis baixados abrem sem sinal e não são apagados pelo iPhone.'}</span></div>
    ${pedido ? '<button type="button" class="off-b" data-i="sim">Instalar</button>' : ''}<button type="button" class="off-b gh" data-i="nao">${pedido ? 'Agora não' : 'Entendi'}</button>`;
  b.onclick = async e => { const k = e.target.closest('[data-i]'); if(!k) return;
    if(k.dataset.i === 'sim'){ await instalar() } else localStorage.setItem('aep:instalar:nao', Date.now());
    b.remove() };
  document.body.appendChild(b);
}
/* cartão com a explicação (área Offline) */
function cartaoInstalar(){
  if(instalado()) return `<div class="off-card"><h3>App instalado</h3><p class="off-mute">Você está usando o app AEP. Os croquis baixados ficam guardados no celular.</p></div>`;
  return `<div class="off-card"><h3>Instalar o app AEP</h3>
    <p>Com o app instalado, a AEP abre como um aplicativo, os croquis baixados funcionam sem sinal e o celular não apaga as cópias sozinho.</p>
    <ul class="off-ul"><li><b>Android (Chrome):</b> toque em <b>Instalar</b> quando o aviso aparecer, ou no menu ⋮ › <b>Instalar app</b> / <b>Adicionar à tela inicial</b>.</li>
    <li>${TXT_IOS}</li></ul>${pedido ? '<button type="button" class="off-b" id="off-inst">Instalar agora</button>' : ''}</div>`;
}

/* ---------------- 2. com sinal / sem sinal ---------------- */
function sinal(){
  const off = !navigator.onLine;
  document.documentElement.classList.toggle('sem-sinal', off);
  document.querySelectorAll('[data-offline-link]').forEach(a => a.hidden = !off);
  document.querySelectorAll('[data-off]').forEach(el => desenhaBotao(el));
  document.dispatchEvent(new CustomEvent('aep:sinal', {detail:{off}}));
  if(!off){ fila.enviar(); verificarVersoes() }
}
addEventListener('online', sinal); addEventListener('offline', sinal);
/* sem sinal, só a área Offline e os croquis baixados ficam abertos (Marcelo, 14/12/2026):
   qualquer outra página vai direto para Minha conta › Offline, ao abrir ou quando o sinal cai */
const PODE_OFFLINE = /conta\/offline\.html$/.test(location.pathname) || !!document.querySelector('script[src*="croqui-guard.js"]');
const paraOffline = () => { if(!navigator.onLine && !PODE_OFFLINE) location.replace(ROOT + 'conta/offline.html') };
addEventListener('offline', paraOffline);
if(!navigator.onLine && !PODE_OFFLINE){ paraOffline(); return }

/* ---------------- 3. acesso offline: trava quando a anuidade vence ----------------
   Vale a data de vencimento guardada no último login com internet. Plano mensal (sem data): vale 35 dias depois da última conferência. */
function liberado(u){
  u = u === undefined ? sessao() : u;
  if(!u || !u.aep) return false;
  if(/^\d{4}-\d{2}-\d{2}$/.test(u.venc || '')) return u.venc >= hoje();
  if(!u.checado) return true;
  return (new Date(hoje()) - new Date(u.checado)) / 864e5 <= 35;
}

/* ---------------- 4. croquis offline ---------------- */
const CH = id => 'aep-croqui-' + id;
const META = 'aep:offline';
const lerMeta = () => { try{ return JSON.parse(localStorage.getItem(META) || '{}') || {} }catch(e){ return {} } };
const gravaMeta = m => localStorage.setItem(META, JSON.stringify(m));
const hash = s => { let h = 0x811c9dc5; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) } return (h >>> 0).toString(16).padStart(8, '0') + '-' + s.length.toString(36) };
const setorDe = id => (D().sectors || []).find(s => s.id === id) || {id, nome:id};
const nomePico = s => { const p = (D().picos || []).find(p => p.id === s.pico); return p ? (p.sigla || p.nome) : '' };
const andamento = {};   // id → 0..1 enquanto baixa
const erros = {};       // id → mensagem
const IMG = /\.(jpe?g|png|webp|gif)$/i;
function imagens(x, out){
  if(typeof x === 'string'){ if(IMG.test(x) && !/^(https?:|data:|blob:)/i.test(x)) out.add(x) }
  else if(Array.isArray(x)) x.forEach(v => imagens(v, out));
  else if(x && typeof x === 'object') Object.values(x).forEach(v => imagens(v, out));
  return out;
}
const cheio = e => e && (e.name === 'QuotaExceededError' || e.code === 22 || /quota|espa/i.test(String(e.message || '')));
/* foto em ~2000 px de largura, JPEG comprimido (as originais continuam online) */
async function comprimir(url){
  const r = await fetch(url, {cache:'no-store'}); if(!r.ok) return null;
  const b = await r.blob();
  try{
    const bm = await createImageBitmap(b), W = bm.width, H = bm.height, k = Math.min(1, 2000 / W);
    if(k === 1 && b.size < 350e3){ bm.close && bm.close(); return b }
    const cv = document.createElement('canvas'); cv.width = Math.round(W*k); cv.height = Math.round(H*k);
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bm, 0, 0, cv.width, cv.height); bm.close && bm.close();
    const out = await new Promise(res => cv.toBlob(res, 'image/jpeg', .8));
    return out && out.size < b.size ? out : b;
  }catch(e){ return b }
}
async function emParalelo(lista, n, fn){ let i = 0; await Promise.all(Array.from({length:Math.min(n, lista.length)}, async () => { while(i < lista.length) await fn(lista[i++]) })) }
async function versaoOnline(id){
  const base = ROOT + 'croquis/' + id + '/';
  const jt = await fetch(base + 'croqui.json', {cache:'no-store'}).then(r => { if(!r.ok) throw new Error('croqui'); return r.text() });
  const mt = await fetch(base + 'mapa.json', {cache:'no-store'}).then(r => r.ok ? r.text() : '', () => '');
  return {jt, mt, versao:hash(jt + '|' + mt)};
}
/* atualizar = true: mantém as fotos já baixadas e só busca o que mudou/entrou */
async function baixar(id, atualizar){
  if(!suporta) throw new Error('Este navegador não guarda croquis offline. Use o Chrome (Android) ou o Safari (iPhone).');
  if(!navigator.onLine) throw new Error('Sem internet agora. Baixe o croqui quando tiver sinal.');
  if(andamento[id] != null) return;
  andamento[id] = 0; delete erros[id]; atualizaBotoes(id);
  const base = ROOT + 'croquis/' + id + '/', s = setorDe(id);
  try{
    if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if(!atualizar && navigator.storage && navigator.storage.estimate){
      const e = await navigator.storage.estimate(); if(e.quota && e.quota - e.usage < 8e6) throw Object.assign(new Error(MSG_CHEIO), {name:'QuotaExceededError'});
    }
    const {jt, mt, versao} = await versaoOnline(id);
    const fotos = [...imagens(JSON.parse(jt), new Set()), ...(mt ? imagens(JSON.parse(mt), new Set()) : []), ...(s.thumb ? [s.thumb] : [])];
    const urls = [...new Set(fotos.map(p => new URL(p, base).href))];
    const c = await caches.open(CH(id));
    const put = (u, blob, type) => c.put(u, new Response(blob, {headers:{'Content-Type':type, 'Content-Length':String(blob.size)}}));
    const live = await fetch(base + 'live.html', {cache:'no-store'}); if(!live.ok) throw new Error('Não foi possível baixar o croqui.');
    await put(base + 'live.html', await live.blob(), 'text/html; charset=utf-8');
    await put(base + 'croqui.json', new Blob([jt], {type:'application/json'}), 'application/json; charset=utf-8');
    if(mt) await put(base + 'mapa.json', new Blob([mt], {type:'application/json'}), 'application/json; charset=utf-8');
    let feitos = 0;
    await emParalelo(urls, 4, async u => {
      if(!(atualizar && await c.match(u))){ const b = await comprimir(u); if(b) await put(u, b, b.type || 'image/jpeg') }
      andamento[id] = ++feitos / urls.length; atualizaBotoes(id);
    });
    /* tamanho real guardado */
    let bytes = 0; for(const k of await c.keys()){ const r = await c.match(k); bytes += +(r.headers.get('Content-Length') || 0) }
    const m = lerMeta(), velho = m[id] || {};
    m[id] = {id, nome:s.nome || id, pico:nomePico(s), bytes, fotos:urls.length, versao, baixado:velho.baixado && atualizar ? velho.baixado : new Date().toISOString(), atualizado:new Date().toISOString()};
    gravaMeta(m);
  }catch(e){
    if(!atualizar) await caches.delete(CH(id)).catch(() => {});
    erros[id] = cheio(e) ? MSG_CHEIO : (e.message || 'Não foi possível baixar.');
    throw new Error(erros[id]);
  }finally{ delete andamento[id]; atualizaBotoes(id) }
}
async function remover(id){
  await caches.delete(CH(id)).catch(() => {});
  const m = lerMeta(); delete m[id]; gravaMeta(m); delete erros[id]; atualizaBotoes(id);
}
/* lista conferida com os caches (o navegador pode ter apagado algum) */
async function lista(){
  const m = lerMeta(); if(!suporta) return [];
  const ks = new Set(await caches.keys()); let mudou = false;
  Object.keys(m).forEach(id => { if(!ks.has(CH(id))){ delete m[id]; mudou = true } });
  if(mudou) gravaMeta(m);
  return Object.values(m).sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt'));
}
/* com internet: confere as versões de 6 em 6 horas e atualiza as cópias que mudaram */
let conferindo = false;
async function verificarVersoes(forcar){
  if(!suporta || !navigator.onLine || conferindo) return;
  const ult = +localStorage.getItem('aep:offline:conferido') || 0;
  if(!forcar && Date.now() - ult < 6*3600e3) return;
  conferindo = true;
  try{
    for(const x of await lista()){
      try{ const v = await versaoOnline(x.id); if(v.versao !== x.versao) await baixar(x.id, true) }catch(e){}
    }
    localStorage.setItem('aep:offline:conferido', Date.now());
  }finally{ conferindo = false }
}

/* botão "Baixar offline" / "Remover offline": <span data-off="<setor>"></span> */
function desenhaBotao(el){
  const id = el.dataset.off, m = lerMeta()[id], off = !navigator.onLine;
  if(!suporta){ el.innerHTML = ''; return }
  if(andamento[id] != null){ el.innerHTML = `<span class="off-st off-ld" role="status">Baixando ${Math.round(andamento[id]*100)}%</span>`; return }
  if(m){ el.innerHTML = `<span class="off-st ok" title="Baixado em ${esc(fData(m.baixado))}">✓ Baixado · ${esc(fMB(m.bytes))}</span><button type="button" class="off-b gh sm off-x" data-acao="remover" title="Remover a cópia offline">Remover</button>`; return }
  el.innerHTML = `<button type="button" class="off-b sm" data-acao="baixar" title="Guardar este croqui no celular para usar sem internet"${off ? ' disabled' : ''}>⬇ Offline</button>` +
    (erros[id] ? `<span class="off-err" role="alert">${esc(erros[id])}${erros[id] === MSG_CHEIO ? ` <a href="${ROOT}conta/offline.html">Ver croquis baixados</a>` : ''}</span>` : '');
}
function atualizaBotoes(id){ document.querySelectorAll(`[data-off="${CSS.escape(id)}"]`).forEach(desenhaBotao); document.dispatchEvent(new CustomEvent('aep:offline', {detail:{id}})) }
function montar(root){ (root || document).querySelectorAll('[data-off]').forEach(desenhaBotao) }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-off] [data-acao]'); if(!b) return;
  e.preventDefault(); e.stopPropagation();
  const id = b.closest('[data-off]').dataset.off;
  if(b.dataset.acao === 'remover'){ if(confirm('Remover a cópia offline deste croqui? Você pode baixar de novo quando tiver internet.')) await remover(id); return }
  try{ await baixar(id) }catch(err){ /* a mensagem já aparece ao lado do botão */ }
}, true);

/* ---------------- 5. fila de contribuições ---------------- */
function bd(){ return new Promise((res, rej) => { const r = indexedDB.open('aep', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('fila', {keyPath:'id'}); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }) }
async function loja(modo, fn){ const db = await bd(); return new Promise((res, rej) => {
  const t = db.transaction('fila', modo), q = fn(t.objectStore('fila')); t.oncomplete = () => res(q && 'result' in q ? q.result : undefined); t.onerror = () => rej(t.error) }) }
const TIPO = {boulder:'Boulder novo', via:'Via nova', atualizacao:'Atualização'};
let enviando = false;
const fila = {
  async add(dados){
    const it = {id:Date.now().toString(36) + Math.random().toString(36).slice(2, 6), quando:new Date().toISOString(), estado:'pendente', dados,
      resumo:{tipo:TIPO[dados.tipo] || dados.tipo, nome:dados.nomeLinha || dados.nomeAtual || '', setor:dados.setorNome || dados.setor || ''}};
    await loja('readwrite', s => s.put(it)); avisaFila(); return it;
  },
  async lista(){ try{ return ((await loja('readonly', s => s.getAll())) || []).sort((a, b) => b.quando.localeCompare(a.quando)) }catch(e){ return [] } },
  async apagar(id){ await loja('readwrite', s => s.delete(id)); avisaFila() },
  /* manda o que está pendente; para no primeiro erro de rede (tenta de novo no próximo "online" ou ao abrir o app) */
  async enviar(){
    const API = (D().config || {}).acessoUrl;
    if(enviando || !navigator.onLine || !API || !('indexedDB' in window)) return;
    enviando = true;
    try{
      for(const it of (await fila.lista()).filter(x => x.estado === 'pendente').reverse()){
        let j;
        try{
          const r = await Promise.race([fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({acao:'contrib', ...it.dados})}),
            new Promise((_, rj) => setTimeout(() => rj(new Error('tempo')), 60000))]);
          j = await r.json();
        }catch(e){ break }
        if(j && j.ok){ it.estado = 'enviado'; it.enviado = new Date().toISOString(); delete it.dados.foto; delete it.dados.fotoLinha }
        else { it.estado = 'erro'; it.erro = ({'nao-associado':'Só associados com a anuidade em dia podem enviar.', limite:'Limite de contribuições do dia: vai de novo amanhã.', dados:'Faltam dados obrigatórios.'})[j && j.erro] || (j && j.erro) || 'Não foi aceita.';
          if(j && j.erro === 'limite'){ it.estado = 'pendente'; break } }
        await loja('readwrite', s => s.put(it)); avisaFila();
      }
    }finally{ enviando = false }
  }
};
function avisaFila(){ document.dispatchEvent(new CustomEvent('aep:fila')) }

/* ---------------- 6. área Offline (conta/offline.html) ---------------- */
async function pagina(main){
  const u = sessao();
  const lim = !!u && ((u.aep && !liberado(u)) || (!u.aep && (u.status === 'vencido' || u.status === 'vencendo')));
  main.innerHTML = `<section class="page-h"><div class="wrap"><div class="crumbs">Minha conta › Offline</div><h1 style="margin:0">Offline</h1>
    <p class="mute" style="margin:6px 0 0" id="off-sit"></p></div></section>
    <div class="section"><div class="wrap off-pg">
      ${!u ? `<div class="notice warn"><b>Você não entrou no site neste celular.</b> Quando tiver internet, entre com seu nome e número AEP para baixar e abrir os croquis offline.</div>` : ''}
      ${lim ? `<div class="notice warn"><b>Croquis offline bloqueados: ${u.status === 'vencendo' ? 'a anuidade está vencendo' : 'a anuidade venceu'}${u.venc ? ' (' + esc(u.venc.split('-').reverse().join('/')) + ')' : ''}.</b> Renove a anuidade e, com internet, entre de novo para liberar.</div>` : ''}
      ${u && !u.aep && !lim ? `<div class="notice">Os croquis offline são dos associados com a anuidade em dia.</div>` : ''}
      <div class="off-card"><h2>Croquis baixados</h2><div id="off-lista"><p class="off-mute">Carregando…</p></div><p class="off-mute small" id="off-esp"></p></div>
      ${u && u.aep ? `<div id="off-contrib"></div><div class="off-card"><h3>Envios desta página</h3><p class="off-mute small" style="margin-top:0">Sem sinal, a contribuição fica <b>pendente</b> e vai sozinha quando a internet voltar (ao abrir o app com sinal).</p><div id="off-fila"></div></div>` : ''}
      ${cartaoInstalar()}
    </div></div>`;
  const sit = () => { const off = !navigator.onLine; const e = main.querySelector('#off-sit');
    if(e) e.innerHTML = off ? '<span class="off-pill off">Sem sinal</span> Aqui estão os croquis guardados no celular e a fila de contribuições.' : '<span class="off-pill">Com internet</span> Esta área aparece em Minha conta só quando o celular está sem sinal.' };
  async function desenhaLista(){
    const L = await lista(), el = main.querySelector('#off-lista'); if(!el) return;
    el.innerHTML = !suporta ? '<p class="off-mute">Este navegador não guarda croquis offline. Use o Chrome (Android) ou o Safari (iPhone), de preferência com o app instalado.</p>'
      : !L.length ? `<p class="off-mute">Nenhum croqui baixado ainda. Com internet, abra a página de um pico (ou o croqui) e toque em <b>⬇ Offline</b>.</p>`
      : `<ul class="off-ls">${L.map(x => `<li><div><b>${esc(x.nome)}</b><span class="off-mute small">${x.pico ? esc(x.pico) + ' · ' : ''}${esc(fMB(x.bytes))} · baixado em ${esc(fData(x.baixado))}${x.atualizado && fData(x.atualizado) !== fData(x.baixado) ? ' · atualizado em ' + esc(fData(x.atualizado)) : ''}</span></div>
          <div class="off-acts">${lim || !u || !u.aep ? '<span class="off-st">🔒 Bloqueado</span>' : `<a class="off-b sm" data-abrir href="${ROOT}croquis/${encodeURIComponent(x.id)}/live.html">${navigator.onLine ? 'Abrir croqui' : 'Baixado'}</a>`}<button type="button" class="off-b gh sm" data-rm="${esc(x.id)}">Remover</button></div></li>`).join('')}</ul>`;
    const esp = main.querySelector('#off-esp');
    if(esp && navigator.storage && navigator.storage.estimate){ const e = await navigator.storage.estimate().catch(() => null);
      if(e && e.quota) esp.textContent = `Total baixado: ${fMB(L.reduce((a, x) => a + (x.bytes || 0), 0))}. Espaço livre para o app: cerca de ${fMB(Math.max(0, e.quota - e.usage))}.` }
  }
  async function desenhaFila(){
    const el = main.querySelector('#off-fila'); if(!el) return;
    const F = await fila.lista();
    el.innerHTML = !F.length ? '<p class="off-mute">Nada na fila.</p>' : `<ul class="off-ls">${F.map(x => `<li><div><b>${esc(x.resumo.tipo)}${x.resumo.nome ? ': ' + esc(x.resumo.nome) : ''}</b><span class="off-mute small">${esc(x.resumo.setor)} · ${esc(fData(x.quando))}${x.erro ? ' · ' + esc(x.erro) : ''}</span></div>
      <div class="off-acts"><span class="off-pill ${x.estado === 'enviado' ? '' : x.estado === 'erro' ? 'err' : 'off'}">${x.estado === 'enviado' ? 'Enviado' : x.estado === 'erro' ? 'Não aceito' : 'Pendente'}</span>${x.estado !== 'pendente' ? `<button type="button" class="off-b gh sm" data-fx="${esc(x.id)}" aria-label="Tirar da lista">×</button>` : ''}</div></li>`).join('')}</ul>
      ${F.some(x => x.estado === 'pendente') && navigator.onLine ? '<button type="button" class="off-b sm" id="off-env">Enviar agora</button>' : ''}`;
  }
  main.addEventListener('click', async e => {
    const r = e.target.closest('[data-rm]'); if(r){ if(confirm('Remover a cópia offline deste croqui?')){ await remover(r.dataset.rm); desenhaLista() } return }
    const f = e.target.closest('[data-fx]'); if(f){ await fila.apagar(f.dataset.fx); return }
    if(e.target.closest('#off-env')){ await fila.enviar(); desenhaFila(); return }
    if(e.target.closest('#off-inst')){ if(await instalar()) pagina(main) }
  });
  document.addEventListener('aep:fila', desenhaFila);
  document.addEventListener('aep:offline', desenhaLista);
  document.addEventListener('aep:sinal', () => { sit(); desenhaFila(); desenhaLista() });
  sit(); desenhaLista(); desenhaFila();
  const ct = main.querySelector('#off-contrib');
  if(ct && window.AEP_CONTRIB && !lim) AEP_CONTRIB.perfil(ct);
}

/* ---------------- 7. estilos ---------------- */
const css = document.createElement('style');
css.textContent = `
[data-off]{display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px 8px}
.off-b{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:42px;padding:0 16px;border-radius:21px;border:2px solid #22481a;background:#22481a;color:#fff;font:700 15px "Source Sans 3",system-ui,sans-serif;text-decoration:none;cursor:pointer;white-space:nowrap}
.off-b:hover{background:#18350f;border-color:#18350f;color:#fff}
.off-b.gh{background:transparent;color:#22481a}.off-b.gh:hover{background:#eef5e8;color:#18350f}
.off-b.sm{min-height:38px;padding:0 13px;font-size:14px}
.off-b[disabled]{background:#e2e1db;border-color:#e2e1db;color:#5b6660;cursor:not-allowed}
.aep-bar .off-b{min-height:34px;border-color:#fff;background:#fff;color:#22481a}.aep-bar .off-b.gh{background:transparent;color:#fff;border-color:rgba(255,255,255,.7)}
.aep-bar .off-b[disabled]{background:rgba(255,255,255,.25);border-color:transparent;color:#fff}
.off-st{font:700 14px "Source Sans 3",system-ui,sans-serif;color:#2f6b1f}.aep-bar .off-st{color:#fff}
.off-ld{color:inherit}
.off-err{flex-basis:100%;font-size:14px;color:#b3261e;font-weight:600}.aep-bar .off-err{color:#ffd9d4}
.off-ban{position:fixed;left:12px;right:12px;bottom:12px;z-index:200;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;max-width:640px;margin:0 auto;background:#fff;color:#18211b;border-radius:16px;padding:12px 14px;box-shadow:0 10px 40px rgba(0,0,0,.28);font:15px/1.4 "Source Sans 3",system-ui,sans-serif}
.off-ban img{width:44px;height:44px;border-radius:10px}.off-ban>div{flex:1 1 220px}.off-ban b{display:block;font-family:Archivo,sans-serif}
.off-ico{display:inline-block;border:1.5px solid currentColor;border-radius:4px;padding:0 3px;font-size:12px;line-height:1.3}
.off-pg{display:grid;gap:20px;max-width:900px}
.off-card{background:var(--card,#fff);border:1px solid var(--line,#e2e1db);border-radius:16px;padding:18px 20px}
.off-card h2,.off-card h3{margin:0 0 10px}
.off-mute{color:var(--mute,#5b6660)}
.off-ul{padding-left:20px}.off-ul li{margin:6px 0}
.off-ls{list-style:none;margin:0;padding:0}
.off-ls li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px;padding:12px 0;border-top:1px solid var(--line,#e2e1db)}
.off-ls li:first-child{border-top:0}.off-ls li>div:first-child{display:grid}
.off-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.off-pill{display:inline-block;font:700 13px Archivo,sans-serif;border-radius:12px;padding:2px 10px;background:#d7efcf;color:#1c4313;margin-right:6px}
.off-pill.off{background:#fff3c4;color:#5c4700}.off-pill.err{background:#f6d3cf;color:#7a1d14}
@media print{.off-ban,[data-off]{display:none!important}}`;
document.head.appendChild(css);

window.AEP_OFF = { ROOT, suporta, baixar, remover, lista, montar, fila, liberado, instalar, instalado, pagina, verificarVersoes, MSG_CHEIO };
sinal(); banner();
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { montar(); banner() }); else montar();
if(navigator.onLine){ setTimeout(() => { fila.enviar(); verificarVersoes() }, 2500) }
/* AEP – Acessos ao app (15/12/2026): cada abertura do app instalado vira uma linha na planilha do Drive (1-SITE_ACCESS).
   Uma vez por abertura (sessionStorage); sem sinal fica em aep:app-fila e sai quando a internet voltar. */
const FILA_APP = 'aep:app-fila';
const lerJ = (k, d) => { try{ return JSON.parse(localStorage.getItem(k) || 'null') || d }catch(e){ return d } };
let enviandoApp = false;
async function enviarApp(){
  const API = (D().config || {}).acessoUrl, F = lerJ(FILA_APP, []);
  if(enviandoApp || !API || !navigator.onLine || !F.length) return;
  enviandoApp = true;
  try{
    const r = await fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({acao:'app', itens:F})});
    const j = await r.json();
    if(j && j.ok) localStorage.setItem(FILA_APP, JSON.stringify(lerJ(FILA_APP, []).slice(F.length)));
  }catch(e){} finally { enviandoApp = false }
}
async function registrarApp(){
  if(!instalado() || sessionStorage.getItem('aep:app-aberto')) return;
  sessionStorage.setItem('aep:app-aberto', '1');
  const e = localStorage.getItem('aep:session'), u = e ? (lerJ('aep:users', {})[e] || null) : null, v = u ? null : lerJ('aep:visitante', null);
  const ua = navigator.userAgent;
  const sistema = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Outro';
  let versao = ''; try{ versao = ((await caches.keys()).find(k => k.startsWith('aep-shell-')) || '').replace('aep-shell-', '') }catch(x){}
  const p = u || v || {};
  const F = lerJ(FILA_APP, []);
  F.push({quando:new Date().toISOString(), nome:p.nome || '', email:p.email || '', aep:(u && u.aep) || '', status:u ? (u.status || '') : v ? 'Visitante' : 'Sem login',
    sistema, versao, semSinal:!navigator.onLine, pagina:location.href.slice(ROOT.length).split(/[?#]/)[0] || 'index.html', aparelho:localStorage.getItem('aep:dispositivo') || ''});
  localStorage.setItem(FILA_APP, JSON.stringify(F.slice(-50)));
  enviarApp();
}
setTimeout(registrarApp, 3000);
addEventListener('online', () => setTimeout(enviarApp, 2000));

/* cadenas e pegões → servidor (página AEP › Análises) */
if(!window.AEP_MARCAS && !document.querySelector('script[src*="marcas.js"]')){ const m = document.createElement('script'); m.src = ROOT + 'assets/js/marcas.js'; document.head.appendChild(m) }
})();
