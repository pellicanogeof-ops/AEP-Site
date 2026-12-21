/* Contribuições aos croquis (só associados com a anuidade em dia). Pedido do Marcelo, 12/12/2026.
   - Perfil › Contribuições ao croqui (página própria, conta/contribuicoes.html, 19/12/2026): Novo Boulder, Nova Via e Atualização.
   - Croqui digital: botão "Sugerir atualização" em cada linha.
   - Tudo vai para a planilha "AEP – Contribuições aos croquis" (pasta 1-SITE_ACCESS do Drive de aepescalada@gmail.com).
     Nada aparece no site antes de a AEP mudar o Status da linha para "Aprovado".
   - Depois de aprovado, o croqui digital junta sozinho as contribuições ao croqui.json quando abre (pode levar até 10 minutos).
   Precisa de assets/js/data.js (config.acessoUrl = Google Apps Script). Ver ferramentas/LEIA-ME.md, seção Contribuições. */
(function(){
'use strict';
const D = window.AEP_DATA || {}, API = (D.config || {}).acessoUrl || '';
const me = document.currentScript;
const ROOT = me.src.replace(/assets\/js\/contrib\.js.*$/, '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sessao = () => { try{ const e = localStorage.getItem('aep:session'); return e ? (JSON.parse(localStorage.getItem('aep:users') || '{}'))[e] || null : null }catch(x){ return null } };

/* ---------- graus e cores (as mesmas faixas do croqui digital) ---------- */
const BOULD = [{lo:0,hi:2,hex:'#f2c518',fg:'#1b1b00',l:'V0–V2'},{lo:3,hi:5,hex:'#2f9e4f',fg:'#fff',l:'V3–V5'},{lo:6,hi:8,hex:'#2477c9',fg:'#fff',l:'V6–V8'},{lo:9,hi:11,hex:'#d62828',fg:'#fff',l:'V9–V11'},{lo:12,hi:99,hex:'#111111',fg:'#fff',l:'V12+'}];
const SPORT = [{lo:0,hi:69,hex:'#f2c518',fg:'#1b1b00'},{lo:70,hi:79,hex:'#2f9e4f',fg:'#fff'},{lo:80,hi:89,hex:'#2477c9',fg:'#fff'},{lo:90,hi:99,hex:'#d62828',fg:'#fff'},{lo:100,hi:998,hex:'#111111',fg:'#fff'},{lo:999,hi:999,hex:'#8a8f8c',fg:'#fff'}];
const GRAUS_B = Array.from({length:17}, (_, i) => 'V' + i);
const GRAUS_S = ['3','4','5','6','6+','7a','7b','7c','8a','8b','8c','9a','9b','9c','10a','10b','10c','11a','Projeto'];
const gk = g => { g = String(g ?? '').trim(); if(/proj/i.test(g)) return 999; const m = g.split(/[\/\s]/)[0].match(/^(\d+)([abc]?)(\+?)$/i); if(!m) return 999; return +m[1]*10 + ({'':0,a:1,b:2,c:3}[m[2].toLowerCase()]) + (m[3] ? 5 : 0) };
const cor = (g, boulder) => { if(boulder){ const n = parseInt(String(g).replace(/^V/i, ''), 10) || 0; return BOULD.find(b => n >= b.lo && n <= b.hi) || BOULD[0] } const n = gk(g); return SPORT.find(b => n >= b.lo && n <= b.hi) || SPORT[5] };

/* ---------- comunicação com o Google Apps Script ---------- */
const comTempo = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tempo')), ms))]);
async function aprovadas(setor){
  if(!API) return [];
  const k = 'aep:contrib:' + setor;
  try{ const c = JSON.parse(sessionStorage.getItem(k) || 'null'); if(c && Date.now() - c.t < 5*60e3) return c.itens }catch(x){}
  /* sem sinal: usa a última lista boa guardada no celular (croquis offline) */
  const guardada = () => { try{ return JSON.parse(localStorage.getItem('aep:contrib-ok:' + setor) || '[]') || [] }catch(x){ return [] } };
  if(!navigator.onLine) return guardada();
  try{
    const r = await comTempo(fetch(API + '?contrib=1&setor=' + encodeURIComponent(setor)), 6000);
    const j = await r.json(); const itens = Array.isArray(j.itens) ? j.itens : [];
    try{ sessionStorage.setItem(k, JSON.stringify({t:Date.now(), itens})); localStorage.setItem('aep:contrib-ok:' + setor, JSON.stringify(itens)) }catch(x){}
    return itens;
  }catch(x){ return guardada() }
}
/* Velocidade (19/12/2026): a página Contribuições ao croqui precisa das aprovadas de TODOS os croquis (busca da Atualização).
   Antes eram 33 chamadas ao Google Apps Script (1 a 6 s cada); agora é uma só (?contrib=1&setor= vazio devolve todas). */
let TODAS = null;
function todasAprovadas(){
  if(TODAS) return TODAS;
  return TODAS = (async () => {
    if(!API) return [];
    try{ const c = JSON.parse(sessionStorage.getItem('aep:contrib:*') || 'null'); if(c && Date.now() - c.t < 5*60e3) return c.itens }catch(x){}
    if(!navigator.onLine) return null;
    try{
      const r = await comTempo(fetch(API + '?contrib=1&setor='), 8000);
      const j = await r.json(); const itens = Array.isArray(j.itens) ? j.itens : [];
      try{ sessionStorage.setItem('aep:contrib:*', JSON.stringify({t:Date.now(), itens})) }catch(x){}
      return itens;
    }catch(x){ TODAS = null; return null }
  })();
}
async function aprovadasDe(setor){
  const t = await todasAprovadas();
  if(!t) return aprovadas(setor);   // sem resposta: usa a lista guardada do setor
  return t.filter(c => c.setor === setor);
}
/* sem sinal (ou sem resposta), a contribuição vai para a fila do celular (assets/js/offline.js) e sai sozinha quando a internet voltar.
   Devolve {ok:true, naFila:true} nesse caso. */
async function enviar(dados){
  if(!API) throw new Error('O envio só funciona com o site ligado ao Google Apps Script (config.acessoUrl).');
  const F = window.AEP_OFF && window.AEP_OFF.fila;
  const paraFila = async () => { await F.add(dados); return {ok:true, naFila:true} };
  if(F && !navigator.onLine) return paraFila();
  let ultimo;
  for(let i = 0; i < 2; i++){
    try{
      const r = await comTempo(fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({acao:'contrib', ...dados})}), 60000);
      const j = await r.json(); if(j && j.ok) return j;
      ultimo = new Error(({ 'nao-associado':'Só associados com a anuidade em dia podem enviar contribuições.', limite:'Você chegou ao limite de contribuições por hoje. Tente de novo amanhã.', dados:'Faltam dados obrigatórios.' })[j && j.erro] || (j && j.erro) || 'Não foi possível enviar.');
      if(j && j.erro) break;
    }catch(e){ ultimo = new Error('Sem resposta do servidor. Confira a internet e tente de novo.'); ultimo.rede = true }
  }
  if(F && ultimo && ultimo.rede) return paraFila();
  throw ultimo;
}
const MSG_FILA = '<div class="ct-ok"><b>Sem sinal agora: sua contribuição ficou guardada no celular como pendente.</b> Ela é enviada sozinha quando a internet voltar (abra o app com sinal). Acompanhe em Minha conta › Offline.</div>';

/* ---------- croqui.json: blocos (boulder) ou setores › blocos (esportiva) ---------- */
function blocos(d){
  if(d.blocks) return [
    ...d.blocks.map(b => ({b, label: new RegExp('^(bloco|pedra|setor)\\s*' + b.number + '\\b', 'i').test(b.name) ? b.name : (b.number != null ? b.number + ' · ' : '') + b.name, foto: true})),
    ...(d.groups || []).map(g => ({b:g, label:g.name + ' (sem foto)', grupo:true}))];
  return (d.sectors || []).flatMap(s => (s.blocks || []).map(b => ({b, sec:s, label: b.name && b.name !== s.name ? s.name + ' · ' + b.name : s.name, foto: true})));
}
const linhaNum = x => {
  const ps = x.sec ? x.sec.blocks.flatMap(b => b.problems) : x.b.problems;
  return Math.max(0, ...ps.map(p => +p.n || 0)) + 1 };
/* junta as contribuições aprovadas ao croqui (sem alterar o arquivo) */
function juntar(d, itens){
  if(!d || !itens || !itens.length) return d;
  const L = blocos(d), autor = c => c.autor ? 'contribuição de ' + c.autor : 'contribuição de associado';
  const quando = c => c.data ? ' (' + c.data + ')' : '';
  const coords = c => c.coords ? 'Coordenadas: ' + c.coords + '.' : '';
  /* foto da contribuição: entra como mais uma foto do bloco (ou do grupo sem foto); a linha só existe se foi desenhada no site */
  const poeFoto = (b, c) => { if(!c.foto || !c.foto.url) return null; b.faces = b.faces || [];
    b.faces.push({image:c.foto.url, w:c.foto.w, h:c.foto.h, vb:[0, 0, c.foto.w, c.foto.h], note:''});
    const fi = b.faces.length - 1; return c.linha && c.linha.d ? [{face:fi, d:c.linha.d, fill:'', start:c.linha.start}] : [] };
  /* posição (Marcelo, 15/12/2026): colunas "Nº no croqui" e "Parte nº" da planilha (ou campos do formulário Via).
     Só Nº: a linha nova entra com esse número (pode ser 11a), antes da primeira via de número maior.
     Nº + Parte: é a parte 1, 2, 3… da via que tem esse número (ex.: Sagatinha = Nº 11, Parte 1 → primeira parte de Sagat).
     Entra logo antes da via inteira e a linha dela aparece dividida em partes. Devolve o bloco onde entrou. */
  const ORD = ['', 'Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta', 'Sétima', 'Oitava', 'Nona'];
  const ordem = q => q.parteNum || Math.max(0, ORD.findIndex((o, i) => i && new RegExp('^' + o, 'i').test(String(q.part || ''))));
  const posicionar = (bs, p, c) => {
    const todas = bs.flatMap(b => (b.problems || []).map(q => [b, q]));
    const num = String(c.numero ?? '').trim(), pt = parseInt(c.parte, 10) || 0;
    if(!num) return null;
    if(pt){ const cand = todas.filter(([, q]) => String(q.n) === num), full = cand.find(([, q]) => !q.part);
      if(cand.length){ const [b0, q0] = full || cand[cand.length - 1];
        p.n = q0.n; p.parteNum = pt; p.part = (ORD[pt] || pt + 'ª') + ' parte' + (full ? ' de ' + full[1].name : ''); if(full) p.parteDe = full[1].id;
        const f = cand.find(([, q]) => !q.part || ordem(q) > pt);
        if(f){ const [b, q] = f; b.problems.splice(b.problems.indexOf(q), 0, p); return b }
        b0.problems.splice(b0.problems.indexOf(q0) + 1, 0, p); return b0 } }
    if(!bs.length) return null;
    const k = parseFloat(num); p.n = /^\d+$/.test(num) ? +num : num;
    const f = todas.find(([, q]) => parseFloat(q.n) > k);
    if(f){ const [b, q] = f; b.problems.splice(b.problems.indexOf(q), 0, p); return b }
    const b = bs[bs.length - 1]; b.problems.push(p); return b };
  itens.forEach(c => { try{
    if(c.tipo === 'correcao' || c.tipo === 'atualizacao'){
      L.forEach(x => x.b.problems.forEach(p => { if(p.id !== c.linhaId) return;
        if(c.nome) p.name = c.nome;
        if(c.grau){ p.grade = c.grau; if(p.gl != null) p.gl = c.grau }
        /* foto também entra em bloco sem foto (grupo): o croqui passa a mostrar a foto desse bloco (17/12/2026) */
        if(c.tipo === 'atualizacao'){ const ln = poeFoto(x.b, c); if(ln && ln.length) p.lines = ln }
        if(c.comentario) p.desc = [p.desc, c.comentario].filter(Boolean).join(' ');
        p.note = [p.note, 'Atualizado com ' + autor(c) + quando(c) + '.'].filter(Boolean).join(' ') }));
      return }
    const p = {id:'ct-' + c.id, name:c.nome || 'Sem nome', grade:c.grau || '?', gl:c.grau || '?', line:null, face:0, sds:false,
      note:(c.tipo === 'via' ? 'Via nova: ' : 'Linha nova: ') + autor(c) + quando(c) + '.', desc:[c.comentario, coords(c)].filter(Boolean).join(' '),
      video:c.video || '', lines:[], sources:['contribuição']};
    if(c.tipo === 'boulder' && d.blocks){
      const x = L.find(x => x.b.id === c.bloco);
      if(x){ if(posicionar([x.b], p, c)){ p.lines = poeFoto(x.b, c) || []; return }
        p.n = linhaNum(x); p.lines = poeFoto(x.b, c) || []; x.b.problems.push(p); return }
      const num = Math.max(0, ...d.blocks.map(b => +b.number || 0)) + 1, b = {id:'ct-b-' + c.id, number:num, name:c.blocoNome || (x ? x.b.name : 'Bloco novo'), note:'Bloco novo: ' + autor(c) + '.', faces:[], problems:[]};
      p.n = 1; p.lines = poeFoto(b, c) || []; b.problems.push(p); d.blocks.push(b); return }
    if(c.tipo === 'via' && d.sectors){
      /* via nova: entra no setor escolhido (ou num setor novo) como um "bloco" próprio, com a foto */
      let s = d.sectors.find(s => s.id === c.bloco);
      if(!s){ s = {id:'ct-s-' + c.id, name:c.blocoNome || 'Setor novo', note:'Setor novo: ' + autor(c) + '.', routes:[], blocks:[]}; d.sectors.push(s) }
      p.n = Math.max(0, ...s.blocks.flatMap(b => b.problems).map(q => +q.n || 0)) + 1; p.bolts = c.protecoes || '';
      const alvo = posicionar(s.blocks, p, c);
      if(alvo){ p.lines = poeFoto(alvo, c) || []; (s.routes = s.routes || []).push({n:p.n, name:p.name, block:alvo.id}); return }
      const b = {id:'ct-b-' + c.id, name:p.name, faces:[], problems:[p]}; p.lines = poeFoto(b, c) || [];
      s.blocks.push(b); (s.routes = s.routes || []).push({n:p.n, name:p.name, block:b.id}) }
  }catch(e){ console.warn('Contribuição ' + c.id + ' não aplicada', e) } });
  return d;
}
/* croqui.json: usa a cópia guardada no aparelho (AEP_SENDS, cache "aep-vias") quando existe; abre na hora da 2ª vez em diante */
async function croqui(setor){
  const S = window.AEP_SENDS, sec = (D.sectors || []).find(s => s.id === setor);
  const base = S && sec ? S.croqui(sec).then(x => JSON.parse(JSON.stringify(x.data))) : fetch(ROOT + 'croquis/' + setor + '/croqui.json').then(r => r.json());
  const [d, itens] = await Promise.all([base, aprovadasDe(setor)]);
  return juntar(d, itens);
}

/* ---------- estilos ---------- */
const css = document.createElement('style');
css.textContent = `
.ct-sug{all:unset;display:inline-block;margin-top:4px;font:600 13px "Source Sans 3",system-ui,sans-serif;color:#3f7f2a;cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.ct-sug:hover,.ct-sug:focus-visible{color:#22481a}
.ct-dlg{border:0;border-radius:16px;padding:0;width:min(520px,calc(100vw - 24px));max-height:calc(100dvh - 24px);box-shadow:0 20px 60px rgba(0,0,0,.35);color:#141814;font:16px/1.5 "Source Sans 3",system-ui,sans-serif}
.ct-dlg::backdrop{background:rgba(10,20,10,.55)}
.ct-dlg{background:#fff;max-width:none;overflow:auto;margin:auto}
.ct-dlg button{position:static;top:auto;right:auto;min-width:0;min-height:0;border-radius:0;font:inherit}
.ct-dlg form{padding:20px 20px 18px}
.ct-dlg h3{margin:0 0 4px;font:800 21px Archivo,sans-serif}
.ct-f{display:grid;gap:14px}
.ct-f label>span,.ct-f .lab{display:block;font-weight:700;font-size:15px;margin-bottom:5px}
.ct-f .req::after{content:" *";color:#c0392b}
.ct-f input[type=text],.ct-f input[type=search],.ct-f input[type=url],.ct-f select,.ct-f textarea{box-sizing:border-box;width:100%;font:inherit;min-height:46px;padding:10px 12px;border-radius:10px;border:1px solid #cfd2ca;background:#fff;color:#141814}
.ct-f textarea{min-height:76px;resize:vertical}
.ct-f input:focus,.ct-f select:focus,.ct-f textarea:focus{outline:2px solid #6aa63a;border-color:#3f7f2a}
.ct-cnt{font-size:13px;color:#5b6660;text-align:right;margin-top:2px}
.ct-graus{display:flex;flex-wrap:wrap;gap:6px}
.ct-f .ct-graus button{min-width:46px;min-height:40px;padding:0 10px;border-radius:20px;border:2px solid transparent;font:700 14px Archivo,sans-serif;cursor:pointer;opacity:.55}
.ct-f .ct-graus button[aria-pressed=true]{opacity:1;outline:3px solid #141814;outline-offset:2px}
.ct-f .ct-graus button:hover{opacity:1}
.ct-draw{position:relative;border-radius:12px;overflow:hidden;background:#1c241c;touch-action:none}
.ct-draw canvas{display:block;width:100%;height:auto;cursor:crosshair;touch-action:none}
.ct-drawbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
.ct-hint{font-size:14px;color:#5b6660}
.ct-ok{border-left:4px solid #3f7f2a;background:#eef5e8;padding:12px 14px;border-radius:0 10px 10px 0}
.ct-err{border-left:4px solid #c0392b;background:#fdecea;padding:12px 14px;border-radius:0 10px 10px 0}
.ct-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:4px}
.ct-f .ct-btn,.ct-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:22px;border:2px solid #3f7f2a;background:#3f7f2a;color:#fff;font:700 16px "Source Sans 3",sans-serif;cursor:pointer}
.ct-btn.gh{background:transparent;color:#22481a}
.ct-btn:disabled{opacity:.45;cursor:not-allowed}
.ct-falta{font-size:14px;color:#8a5a00}
.ct-f input[type=number]{box-sizing:border-box;width:100%;font:inherit;min-height:46px;padding:10px 12px;border-radius:10px;border:1px solid #cfd2ca;background:#fff;color:#141814}
.ct-dois{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ct-f .ct-sub{font-weight:400;font-size:14px;color:#5b6660}
.ct-modo{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
.ct-f .ct-modo button{min-height:40px;padding:0 14px;border-radius:20px;border:2px solid #cfd2ca;background:#fff;color:#22481a;font:600 15px "Source Sans 3",sans-serif;cursor:pointer}
.ct-f .ct-modo button[aria-pressed=true]{border-color:#3f7f2a;background:#eef5e8}
.ct-draw.pronta canvas{cursor:default}
.ct-fl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.ct-seg{display:inline-flex;border:1px solid #cfd2ca;border-radius:20px;overflow:hidden}
.ct-f .ct-seg button{min-height:38px;padding:0 14px;border:0;background:#fff;color:#22481a;font:600 15px "Source Sans 3",sans-serif;cursor:pointer}
.ct-f .ct-seg button+button{border-left:1px solid #cfd2ca}
.ct-f .ct-seg button[aria-pressed=true]{background:#3f7f2a;color:#fff}
.ct-f select.ct-psel{width:auto;flex:1 1 180px;min-height:40px;padding:6px 10px}
.ct-faixas{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.ct-f .ct-faixas button{min-height:32px;padding:0 10px;border-radius:16px;border:2px solid var(--c);background:#fff;color:#141814;font:700 13px Archivo,sans-serif;cursor:pointer}
.ct-f .ct-faixas button[aria-pressed=true]{background:var(--c);color:var(--fg)}
.ct-f .ct-faixas .ct-limpa{border:0;background:none;color:#3f7f2a;text-decoration:underline;font:600 14px "Source Sans 3",sans-serif;padding:0 4px}
.ct-tree{margin-top:10px;border:1px solid #e1e4dc;border-radius:12px;padding:6px;max-height:440px;overflow:auto}
.ct-tree-h{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:2px 6px 6px;font-size:14px;color:#5b6660}
.ct-f .ct-tree-h button{border:0;background:none;padding:0;color:#3f7f2a;font:600 14px "Source Sans 3",sans-serif;cursor:pointer;text-decoration:underline}
.ct-f .ct-tr{display:flex;align-items:center;gap:6px;width:100%;min-height:38px;padding:4px 6px;border:0;border-radius:8px;background:none;color:#141814;font:600 15px "Source Sans 3",sans-serif;text-align:left;cursor:pointer}
.ct-f .ct-tr:hover,.ct-f .ct-lf:hover{background:#f3f6ef}
.ct-f .ct-tr.n1{font:700 16px Archivo,sans-serif}
.ct-f .ct-tr.n3{font-weight:400}
.ct-ar{display:inline-block;width:18px;flex:none;font-size:18px;line-height:1;color:#5b6660;transition:transform .15s}
.ct-tr[aria-expanded=true] .ct-ar{transform:rotate(90deg)}
.ct-nm{flex:1;min-width:0}
.ct-n{font:700 13px Archivo,sans-serif;color:#7a817c}
.ct-fi{padding-left:18px;border-left:1px solid #e1e4dc;margin-left:14px}
.ct-f .ct-lf{display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:4px 8px;border:0;border-radius:8px;background:none;color:#141814;font:15px "Source Sans 3",sans-serif;text-align:left;cursor:pointer}
.ct-mais{padding:4px 8px;font-size:14px;color:#5b6660}
.ct-f .ct-tick{display:flex;gap:10px;align-items:flex-start;font-size:15px;cursor:pointer;line-height:1.35}
.ct-f .ct-tick input{width:20px;height:20px;flex:none;margin:1px 0 0;accent-color:#3f7f2a}
.ct-chip{display:inline-block;padding:0 8px;border-radius:10px;font:700 13px Archivo,sans-serif}
@media (max-width:640px){ .ct-acts .ct-btn{flex:1 1 auto} }`;
document.head.appendChild(css);

/* ---------- peças do formulário ---------- */
function seletorGrau(el, boulder, valor, aoMudar){
  const lista = boulder ? GRAUS_B : GRAUS_S;
  el.innerHTML = lista.map(g => { const B = cor(g, boulder); return `<button type="button" data-g="${g}" aria-pressed="${g === valor}" style="background:${B.hex};color:${B.fg}">${g}</button>` }).join('');
  el.onclick = e => { const b = e.target.closest('[data-g]'); if(!b) return; el.querySelectorAll('[data-g]').forEach(x => x.setAttribute('aria-pressed', x === b)); aoMudar(b.dataset.g) };
}
function contador(t, out){ const f = () => out.textContent = t.value.length + '/150'; t.addEventListener('input', f); f() }
const videoOk = v => !v || /^https?:\/\/\S+\.\S+/.test(v);

/* editor de foto. Dois jeitos (Marcelo, 12/12/2026):
   - "desenhar": envia a foto e desenha a linha no próprio site, com o dedo ou o mouse (a linha fica destacável no croqui);
   - "pronta": envia uma foto que já tem a linha desenhada em outro aplicativo (aparece como foto, sem destaque).
   A foto é reduzida para no máximo 1400 px antes de enviar. */
function editorFoto(box, aoMudar, opcional){
  let img = null, W = 0, H = 0, pts = [], cv = null, ctx = null, desenhando = false, corLinha = '#f2c518', modo = 'desenhar';
  const k = () => Math.max(W, H) / 520;
  box.innerHTML = `<div class="ct-modo" role="group" aria-label="Como enviar a foto">
      <button type="button" data-m="desenhar" aria-pressed="true">Desenhar a linha aqui</button>
      <button type="button" data-m="pronta" aria-pressed="false">Já tenho a foto com a linha</button></div>
    <div class="ct-fbox"></div>`;
  const fb = box.querySelector('.ct-fbox');
  function vazio(){
    img = null; pts = [];
    fb.innerHTML = `<label class="ct-btn gh">Escolher foto<input type="file" accept="image/*" hidden></label> <span class="ct-hint">${modo === 'desenhar' ? 'Depois de escolher, desenhe a linha na foto.' : 'Envie a foto com a linha já desenhada.'}${opcional ? ' (opcional)' : ''}</span>`;
    fb.querySelector('input').onchange = e => { const f = e.target.files[0]; if(f) carregar(f).then(aoMudar, x => alert(x.message)) };
  }
  function pintar(){
    if(!ctx) return; ctx.drawImage(img, 0, 0, W, H);
    if(modo === 'desenhar' && pts.length > 1){
      ctx.lineJoin = ctx.lineCap = 'round';
      [['rgba(0,0,0,.55)', 11], ['#fff', 9], [corLinha, 5.5]].forEach(([c, w]) => { ctx.strokeStyle = c; ctx.lineWidth = w*k(); ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke() });
      ctx.fillStyle = corLinha; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3*k(); ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 9*k(), 0, 7); ctx.fill(); ctx.stroke();
    }
  }
  const ponto = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height] };
  function carregar(arq){
    return new Promise((ok, falha) => { const im = new Image(); im.onload = () => {
      const s = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)); W = Math.round(im.naturalWidth*s); H = Math.round(im.naturalHeight*s); img = im; pts = [];
      fb.innerHTML = `<div class="ct-draw${modo === 'pronta' ? ' pronta' : ''}"><canvas width="${W}" height="${H}" aria-label="${modo === 'desenhar' ? 'Foto: desenhe a linha com o dedo ou o mouse' : 'Foto enviada'}"></canvas></div>
        <div class="ct-drawbar"><span class="ct-hint">${modo === 'desenhar' ? 'Desenhe a linha: comece na saída e vá até o topo, sem soltar.' : 'Foto com a linha já desenhada.'}</span>
        ${modo === 'desenhar' ? '<button type="button" class="ct-btn gh" data-a="apaga" style="margin-left:auto">Apagar linha</button>' : ''}<label class="ct-btn gh"${modo === 'desenhar' ? '' : ' style="margin-left:auto"'}>Trocar foto<input type="file" accept="image/*" hidden></label>${opcional ? '<button type="button" class="ct-btn gh" data-a="tira">Tirar foto</button>' : ''}</div>`;
      cv = fb.querySelector('canvas'); ctx = cv.getContext('2d'); pintar();
      if(modo === 'desenhar'){
        cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); desenhando = true; pts = [ponto(e)]; pintar() });
        cv.addEventListener('pointermove', e => { if(!desenhando) return; e.preventDefault(); const p = ponto(e), u = pts[pts.length - 1]; if(Math.hypot(p[0] - u[0], p[1] - u[1]) >= 3*k()){ pts.push(p); pintar() } });
        const fim = () => { if(!desenhando) return; desenhando = false; if(pts.length < 3) pts = []; pintar(); aoMudar() };
        cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
      }
      fb.onclick = e => { const a = e.target.closest('[data-a]'); if(!a) return; if(a.dataset.a === 'apaga'){ pts = []; pintar() } else vazio(); aoMudar() };
      fb.querySelector('input[type=file]').onchange = e => { const f = e.target.files[0]; if(f) carregar(f).then(aoMudar, () => {}) };
      URL.revokeObjectURL(im.src); ok() };
      im.onerror = () => falha(new Error('Arquivo de imagem inválido.')); im.src = URL.createObjectURL(arq) });
  }
  box.querySelector('.ct-modo').onclick = e => { const b = e.target.closest('[data-m]'); if(!b || b.dataset.m === modo) return; modo = b.dataset.m;
    box.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x === b)); vazio(); aoMudar() };
  function caminho(){
    let p = pts; const max = 400; if(p.length > max){ const s = p.length / max; p = Array.from({length:max}, (_, i) => pts[Math.floor(i*s)]).concat([pts[pts.length - 1]]) }
    return p.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ');
  }
  /* velocidade (19/12/2026): a foto com a linha só serve para a AEP revisar, então vai menor (900 px), e o envio fica mais leve */
  function jpeg(comLinha){ const s = comLinha ? Math.min(1, 900 / Math.max(W, H)) : 1, c = document.createElement('canvas'); c.width = Math.round(W*s); c.height = Math.round(H*s); const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
    if(comLinha) g.drawImage(cv, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', comLinha ? .75 : .82).split(',')[1] }
  vazio();
  return {
    tem: () => !!img, pronta: () => !!img && (modo === 'pronta' || pts.length > 2),
    falta: () => !img ? 'foto' : (modo === 'desenhar' && pts.length < 3 ? 'linha desenhada na foto' : ''),
    cor: c => { corLinha = c; pintar() },
    dados: () => !img ? {} : modo === 'pronta'
      ? {modoFoto:'pronta', w:W, h:H, foto:jpeg(false), fotoLinha:'', linha:null}
      : {modoFoto:'desenhar', w:W, h:H, foto:jpeg(false), fotoLinha:jpeg(true), linha:{d:caminho(), start:pts[0].map(v => Math.round(v*10)/10)}}
  };
}

/* ---------- Perfil › Contribuições ao croqui: Novo Boulder, Nova Via e Atualização (Marcelo, 12/12/2026; página própria 19/12/2026) ---------- */
const pepB = (((D.picos || []).find(p => p.id === 'pep') || {}).subs || []).find(s => s.id === 'boulders');
const EH_BOULDER = new Set([...(pepB ? pepB.setores : []), 'pousoalto', ...(D.sectors || []).filter(s => s.pico === 'pousoalto').map(s => s.id)]);
const nomeSetor = id => { const s = (D.sectors || []).find(s => s.id === id), p = s && (D.picos || []).find(p => p.id === s.pico); const g = p && (p.sigla || p.nome); return s ? s.nome + (g && g !== s.nome ? ' · ' + g : '') : id };
const coordFmt = v => { const m = String(v || '').replace(/\s+/g, ' ').trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)[,; ]+\s*(-?\d{1,3}(?:[.,]\d+)?)$/); return m ? m[1].replace(',', '.') + ', ' + m[2].replace(',', '.') : '' };
const coordOk = v => { if(!v) return true; const m = v.replace(/\s+/g, ' ').match(/^(-?\d{1,2}(?:[.,]\d+)?)[,; ]+\s*(-?\d{1,3}(?:[.,]\d+)?)$/); if(!m) return false;
  const a = +m[1].replace(',', '.'), b = +m[2].replace(',', '.'); return Math.abs(a) <= 90 && Math.abs(b) <= 180 };
let INDICE = null, INDICE_P = null;   // busca da Atualização: todas as linhas de todos os croquis (carregada uma vez só)
function indice(){
  if(INDICE) return Promise.resolve(INDICE);
  return INDICE_P || (INDICE_P = montarIndice().catch(e => { INDICE_P = null; throw e }));
}
async function montarIndice(){
  const ids = (D.sectors || []).map(s => s.id);
  const todos = await Promise.all(ids.map(id => croqui(id).then(d => [id, d], () => null)));
  INDICE = todos.filter(Boolean).flatMap(([id, d]) => blocos(d).flatMap(x => x.b.problems.map(p => ({setor:id, boulder:!!d.blocks, x, p,
    txt:[p.name, p.gl || p.grade, x.label, nomeSetor(id)].join(' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}))));
  INDICE.forEach((x, i) => x.i = i);
  return INDICE;
}

function perfil(alvo, tipo0, msg0){
  const u = sessao(); if(!u) return;
  const lista = f => '<option value="">Escolha</option>' + (D.sectors || []).filter(s => f(EH_BOULDER.has(s.id))).map(s => `<option value="${esc(s.id)}">${esc(nomeSetor(s.id))}</option>`).join('');
  todasAprovadas();   // já começa a buscar as aprovadas enquanto a pessoa preenche
  alvo.innerHTML = `<div class="card ct-card">
    <div class="guia-tabs" role="tablist">
      <button role="tab" data-t="boulder" aria-selected="true">Adicionar Boulder</button>
      <button role="tab" data-t="via" aria-selected="false">Adicionar Via</button>
      <button role="tab" data-t="atualizacao" aria-selected="false">Atualização</button></div>
    <form class="ct-f" id="ct-form" novalidate>
      <p class="ct-hint" id="ct-sobre" style="margin:0"></p>
      <div data-em="boulder via"><label><span class="req" id="ct-setor-t">Setor</span><select id="ct-setor"></select></label></div>
      <div data-em="atualizacao"><div id="ct-escolha"><label><span class="req">Buscar via ou boulder</span><input type="search" id="ct-busca" autocomplete="off" placeholder="Digite o nome, o grau ou o setor"></label>
        <div id="ct-filt"></div><div class="ct-tree" id="ct-tree"></div></div><div id="ct-sel"></div></div>
      <div id="ct-aviso"></div>
      <div data-em="boulder via" id="ct-w-bloco" hidden><label><span class="req" id="ct-bloco-t">Bloco</span><select id="ct-bloco"></select></label>
        <label id="ct-w-bnome" hidden style="margin-top:10px;display:block"><span class="req" id="ct-bnome-t">Nome do bloco</span><input type="text" id="ct-bnome" maxlength="80"></label></div>
      <div data-em="boulder via atualizacao" id="ct-w-nome"><label><span id="ct-nome-t" class="req">Nome</span><input type="text" id="ct-nome" maxlength="80"></label></div>
      <div id="ct-w-grau"><span class="lab req" id="ct-grau-t">Graduação</span><div class="ct-graus" id="ct-graus"></div></div>
      <div data-em="via"><span class="lab req">Proteções</span><div class="ct-dois">
        <label><span class="ct-sub">Nº de costuras</span><input type="number" id="ct-prot" min="0" max="99" inputmode="numeric"></label>
        <label><span class="ct-sub">Topo</span><input type="text" id="ct-top" maxlength="40" placeholder="ex.: 2 ou 2 chapas + corrente"></label></div></div>
      <div data-em="via"><span class="lab">Posição no croqui</span>
        <label class="ct-tick"><input type="checkbox" id="ct-tem-parte"> Já existe alguma parte desta via no croqui (Parte 1, Parte 2…)?</label>
        <span class="ct-hint" id="ct-parte-h">Sem marcar: é uma via nova e entra no fim da lista do setor.</span>
        <div id="ct-w-parte" hidden><div class="ct-dois" style="margin-top:8px">
          <label><span class="ct-sub req">Nº da via no croqui</span><input type="text" id="ct-num" maxlength="4" inputmode="numeric" placeholder="ex.: 11"></label>
          <label><span class="ct-sub req">Esta é a parte nº</span><input type="number" id="ct-parte" min="1" max="9" inputmode="numeric" placeholder="ex.: 1"></label></div>
          <span class="ct-hint">Ex.: Sagatinha é a primeira parte de Sagat (nº 11): Nº 11, Parte 1.</span></div></div>
      <div id="ct-w-foto"><span class="lab" id="ct-foto-t">Foto com a linha</span><div id="ct-foto"></div></div>
      <div data-em="atualizacao" id="ct-w-dup"><span class="lab">Linha duplicada</span>
        <label class="ct-tick"><input type="checkbox" id="ct-dup"> Esta linha aparece duas vezes no croqui (com o mesmo nome ou com outro)</label>
        <div id="ct-w-dupsel" hidden style="margin-top:8px"><label><span class="ct-sub req">Qual é a outra linha?</span><select id="ct-dupsel"></select></label>
          <span class="ct-hint">A AEP confere e deixa só uma no croqui.</span></div></div>
      <div data-em="boulder via"><label><span>Localização (coordenadas)</span><input type="text" id="ct-coord" maxlength="60" placeholder="-15.8001, -48.8137"></label>
        <div class="ct-drawbar"><button type="button" class="ct-btn gh" id="ct-gps">Usar minha localização</button><a class="ct-hint" id="ct-mapa" target="_blank" rel="noopener" hidden>Ver no mapa ↗</a></div></div>
      <label><span>Comentário</span><textarea id="ct-com" maxlength="150" placeholder="Saída, dicas, onde fica (até 150 caracteres)"></textarea><div class="ct-cnt" id="ct-cnt"></div></label>
      <div data-em="boulder"><label><span>Link do vídeo</span><input type="url" id="ct-video" maxlength="300" placeholder="https://www.youtube.com/… ou https://www.instagram.com/…"></label></div>
      <div id="ct-msg"></div>
      <div class="ct-acts"><span class="ct-falta" id="ct-falta" style="margin-right:auto;align-self:center"></span><button class="ct-btn" id="ct-env" disabled>Enviar para revisão</button></div>
    </form></div>`;
  const $ = id => alvo.querySelector('#' + id);
  const st = {tipo:'boulder', setor:'', d:null, boulder:true, bloco:'', grau:'', sel:null};
  let foto = null;
  const SOBRE = {
    boulder:'Um boulder que não está no croqui (PEP Boulders e Serra do Pouso Alto).',
    via:'Uma via esportiva que não está no croqui.',
    atualizacao:'Busque a via ou o boulder e envie o grau certo, uma foto com a linha ou um comentário.'};
  contador($('ct-com'), $('ct-cnt'));
  const v = id => $(id).value.trim();
  const ehNovo = () => st.bloco === '__novo';
  function graus(){
    const bould = st.tipo === 'atualizacao' ? (st.sel ? st.sel.boulder : null) : st.tipo === 'boulder';
    if(bould == null){ $('ct-graus').innerHTML = '<span class="ct-hint">Escolha a via ou o boulder primeiro.</span>'; return }
    seletorGrau($('ct-graus'), bould, st.grau, g => { st.grau = g; foto && foto.cor(cor(g, bould).hex); checar() });
  }
  function novaFoto(){ foto = editorFoto($('ct-foto'), checar, st.tipo === 'atualizacao') }
  function mostrar(){
    const t = st.tipo;
    alvo.querySelectorAll('[data-em]').forEach(e => e.hidden = !e.dataset.em.split(' ').includes(t));
    $('ct-sobre').textContent = SOBRE[t];
    $('ct-setor-t').textContent = t === 'via' ? 'Croqui' : 'Setor';
    $('ct-bloco-t').textContent = t === 'via' ? 'Setor' : 'Bloco';
    $('ct-bnome-t').textContent = t === 'via' ? 'Nome do setor novo' : 'Nome do bloco novo';
    $('ct-w-bloco').hidden = t === 'atualizacao' || !st.d;
    $('ct-w-bnome').hidden = !ehNovo();
    $('ct-nome-t').className = t === 'atualizacao' ? '' : 'req';
    $('ct-nome-t').textContent = t === 'atualizacao' ? 'Corrigir o nome' + (st.sel ? ' (hoje: ' + st.sel.p.name + ')' : '') : 'Nome';
    $('ct-w-parte').hidden = !$('ct-tem-parte').checked; $('ct-parte-h').hidden = $('ct-tem-parte').checked;
    $('ct-w-dupsel').hidden = !$('ct-dup').checked;
    $('ct-grau-t').className = 'lab' + (t === 'atualizacao' ? '' : ' req');
    $('ct-grau-t').textContent = t === 'atualizacao' ? 'Graduação correta' : 'Graduação';
    $('ct-foto-t').className = 'lab' + (t === 'atualizacao' ? '' : ' req');
    const semSel = t === 'atualizacao' && !st.sel;
    $('ct-w-nome').hidden = semSel; $('ct-w-grau').hidden = semSel; $('ct-w-foto').hidden = semSel; if(semSel) $('ct-w-dup').hidden = true;
    if(st.d && t !== 'atualizacao'){
      const L = t === 'via' ? (st.d.sectors || []).map(s => ({id:s.id, label:s.name})) : blocos(st.d).map(x => ({id:x.b.id, label:x.label}));
      $('ct-bloco').innerHTML = '<option value="">Escolha</option>' + L.map(x => `<option value="${esc(x.id)}"${x.id === st.bloco ? ' selected' : ''}>${esc(x.label)}</option>`).join('') +
        `<option value="__novo"${ehNovo() ? ' selected' : ''}>➕ ${t === 'via' ? 'Outro setor (escrever o nome)' : 'Outro bloco (escrever o nome)'}</option>`;
    }
    checar();
  }
  function faltas(){
    const t = st.tipo, f = [];
    if(t === 'atualizacao'){
      if(!st.sel) return ['escolher a via ou o boulder'];
      const dup = $('ct-dup').checked, p = st.sel.p, mudou = (v('ct-nome') && v('ct-nome') !== p.name) || (st.grau && st.grau !== String(p.gl || p.grade)) || foto.tem() || v('ct-com') || dup;
      if(!mudou) f.push('alguma mudança (nome, graduação, foto, duplicada ou comentário)');
      if(dup && !$('ct-dupsel').value) f.push('a outra linha (duplicada)');
      if(foto.tem() && foto.falta()) f.push(foto.falta());
      if(!v('ct-nome')) f.push('nome');
      return f;
    }
    if(!st.setor) return [t === 'via' ? 'croqui' : 'setor'];
    if(!st.bloco) f.push(t === 'via' ? 'setor' : 'bloco');
    if(ehNovo() && !v('ct-bnome')) f.push(t === 'via' ? 'nome do setor novo' : 'nome do bloco novo');
    if(!v('ct-nome')) f.push('nome');
    if(!st.grau) f.push('graduação');
    if(t === 'via' && (v('ct-prot') === '' || v('ct-top') === '')) f.push('proteções e top');
    if(t === 'via' && $('ct-tem-parte').checked){
      if(!/^\d{1,3}[a-z]?$/i.test(v('ct-num'))) f.push('nº da via no croqui (ex.: 11 ou 11a)');
      if(!/^[1-9]$/.test(v('ct-parte'))) f.push('parte nº de 1 a 9') }
    if(foto.falta()) f.push(foto.falta());
    if((t === 'boulder' || t === 'via') && !coordOk(v('ct-coord'))) f.push('coordenadas válidas (ex.: -15.8001, -48.8137)');
    if(t === 'boulder' && !videoOk(v('ct-video'))) f.push('link do vídeo válido (começa com https://)');
    return f;
  }
  function checar(){ const f = faltas(); $('ct-env').disabled = f.length > 0; $('ct-falta').textContent = f.length ? 'Falta: ' + f.join(', ') + '.' : '';
    const c = v('ct-coord'); $('ct-mapa').hidden = !c || !coordOk(c); if(c && coordOk(c)) $('ct-mapa').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(coordFmt(c)) }
  function aba(t){
    st.tipo = t; st.setor = ''; st.d = null; st.bloco = ''; st.grau = ''; st.sel = null;
    alvo.querySelectorAll('.guia-tabs [data-t]').forEach(x => x.setAttribute('aria-selected', x.dataset.t === t));
    $('ct-setor').innerHTML = t === 'via' ? lista(b => !b) : lista(b => b);
    ['ct-nome', 'ct-bnome', 'ct-com', 'ct-video', 'ct-coord', 'ct-prot', 'ct-top', 'ct-busca', 'ct-num', 'ct-parte'].forEach(id => $(id).value = '');
    $('ct-tem-parte').checked = false; $('ct-dup').checked = false; $('ct-dupsel').innerHTML = '';
    $('ct-com').dispatchEvent(new Event('input')); $('ct-sel').innerHTML = ''; $('ct-escolha').hidden = false; $('ct-aviso').innerHTML = ''; $('ct-msg').innerHTML = '';
    novaFoto(); graus(); mostrar();
    if(t === 'atualizacao'){ filtros(); arvoreAt();
      indice().then(() => { if(st.tipo === 'atualizacao' && !st.sel) arvoreAt() }, () => { $('ct-tree').innerHTML = '<div class="ct-err">Não foi possível carregar os croquis. Confira a internet e abra a aba de novo.</div>' }) }
  }
  alvo.querySelector('.guia-tabs').onclick = e => { const b = e.target.closest('[data-t]'); if(b && b.dataset.t !== st.tipo) aba(b.dataset.t) };
  $('ct-setor').onchange = async e => {
    st.setor = e.target.value; st.d = null; st.bloco = ''; $('ct-msg').innerHTML = '';
    if(st.setor){ $('ct-aviso').innerHTML = '<span class="ct-hint">Carregando o croqui…</span>';
      try{ st.d = await croqui(st.setor); $('ct-aviso').innerHTML = '' }
      catch(x){ $('ct-aviso').innerHTML = '<div class="ct-err">Não foi possível carregar o croqui deste setor.' + (navigator.onLine ? '' : ' Sem sinal, só os croquis baixados para uso offline aparecem aqui.') + '</div>' } }
    mostrar() };
  $('ct-bloco').onchange = e => { st.bloco = e.target.value; mostrar() };
  /* Atualização em árvore (Marcelo, 21/12/2026): Pico › Croqui › Bloco ou setor › linhas, com setas para abrir
     (como a árvore de Minhas análises), a busca no topo e filtros de modalidade, faixa de grau e pico. */
  const at = {mod:'', faixas:new Set(), pico:'', aberto:new Set()};
  const RS = ['até 6+', '7a–7c', '8a–8c', '9a–9c', '10a+'];
  const picoDe = id => { const s = (D.sectors || []).find(s => s.id === id), p = s && (D.picos || []).find(p => p.id === s.pico); return p ? {id:p.id, nome:p.nome} : {id:'outros', nome:'Outros'} };
  const nomeCroqui = id => ((D.sectors || []).find(s => s.id === id) || {}).nome || id;
  const faixaDe = x => { const B = cor(x.p.gl || x.p.grade, x.boulder); return x.boulder ? BOULD.indexOf(B) : SPORT.indexOf(B) };
  const norm = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const filtrando = () => !!(v('ct-busca') || at.mod || at.pico || at.faixas.size);
  function filtros(){
    const picos = [...new Map((D.sectors || []).map(s => { const p = picoDe(s.id); return [p.id, p] })).values()];
    $('ct-filt').innerHTML = `<div class="ct-fl"><div class="ct-seg" role="group" aria-label="Modalidade">${[['', 'Todos'], ['b', 'Boulders'], ['v', 'Vias']].map(([k, l]) => `<button type="button" data-mod="${k}" aria-pressed="${at.mod === k}">${l}</button>`).join('')}</div>
      <select class="ct-psel" id="ct-pico" aria-label="Pico"><option value="">Todos os picos</option>${picos.map(p => `<option value="${esc(p.id)}"${p.id === at.pico ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div>
      <div class="ct-faixas" role="group" aria-label="Faixa de grau">${BOULD.map((b, i) => `<button type="button" data-fx="${i}" aria-pressed="${at.faixas.has(i)}" style="--c:${b.hex};--fg:${b.fg}">${at.mod === 'v' ? RS[i] : at.mod === 'b' ? b.l : b.l + ' · ' + RS[i]}</button>`).join('')}${filtrando() ? '<button type="button" class="ct-limpa" data-limpa="1">Limpar filtros</button>' : ''}</div>`;
  }
  function filtrados(){
    const ws = norm(v('ct-busca')).split(/\s+/).filter(Boolean);
    return INDICE.filter(x => (!at.mod || (at.mod === 'b') === x.boulder) && (!at.pico || picoDe(x.setor).id === at.pico)
      && (!at.faixas.size || at.faixas.has(faixaDe(x))) && ws.every(w => x.txt.includes(w)));
  }
  function arvoreAt(abrir){
    const box = $('ct-tree');
    if(!INDICE){ box.innerHTML = '<span class="ct-hint">Carregando os croquis…</span>'; return }
    const L = filtrados();
    if(!L.length){ box.innerHTML = '<p class="ct-hint" style="margin:6px">Nada encontrado. Mude a busca ou os filtros.</p>'; return }
    /* Pico › Croqui › Bloco (boulder) ou setor (via) › linhas */
    const T = new Map();
    L.forEach(x => { const P = picoDe(x.setor); let p = T.get(P.id); if(!p) T.set(P.id, p = {k:P.id, nome:P.nome, f:new Map(), n:0}); p.n++;
      let c = p.f.get(x.setor); if(!c) p.f.set(x.setor, c = {k:P.id + '/' + x.setor, nome:nomeCroqui(x.setor), f:new Map(), n:0}); c.n++;
      const bk = x.x.b.id || x.x.label; let b = c.f.get(bk); if(!b) c.f.set(bk, b = {k:c.k + '/' + bk, nome:x.x.label, linhas:[], n:0}); b.n++; b.linhas.push(x) });
    /* com busca ou filtro e poucas linhas, já abre tudo */
    if(abrir && filtrando() && L.length <= 60) T.forEach(p => { at.aberto.add(p.k); p.f.forEach(c => { at.aberto.add(c.k); c.f.forEach(b => at.aberto.add(b.k)) }) });
    const ab = k => at.aberto.has(k);
    const no = (k, nome, n, nv, dentro) => `<div><button type="button" class="ct-tr n${nv}" data-ab="${esc(k)}" aria-expanded="${ab(k)}"><span class="ct-ar" aria-hidden="true">›</span><span class="ct-nm">${esc(nome)}</span><span class="ct-n">${n}</span></button>${ab(k) ? `<div class="ct-fi">${dentro()}</div>` : ''}</div>`;
    const MAX = 200;
    const linhas = b => b.linhas.slice(0, MAX).map(x => { const g = x.p.gl || x.p.grade, B = cor(g, x.boulder);
      return `<button type="button" class="ct-lf" data-i="${x.i}"><span class="ct-chip" style="background:${B.hex};color:${B.fg}">${esc(g)}</span><span>${x.p.n != null ? esc(x.p.n) + '. ' : ''}${esc(x.p.name)}</span></button>` }).join('')
      + (b.linhas.length > MAX ? `<div class="ct-mais">e mais ${b.linhas.length - MAX}. Use a busca para achar.</div>` : '');
    const blocosDe = c => [...c.f.values()].map(b => no(b.k, b.nome, b.n, 3, () => linhas(b))).join('');
    const croquisDe = p => { const cs = [...p.f.values()];
      return cs.length === 1 && cs[0].nome === p.nome ? blocosDe(cs[0]) : cs.map(c => no(c.k, c.nome, c.n, 2, () => blocosDe(c))).join('') };
    box.innerHTML = `<div class="ct-tree-h"><span>${L.length.toLocaleString('pt-BR')} ${L.length === 1 ? 'linha' : 'linhas'}${filtrando() ? (L.length === 1 ? ' encontrada' : ' encontradas') : ''}</span>${at.aberto.size ? '<button type="button" data-fecha="1">Fechar tudo</button>' : ''}</div>`
      + [...T.values()].map(p => no(p.k, p.nome, p.n, 1, () => croquisDe(p))).join('');
  }
  let tb = 0;
  $('ct-busca').addEventListener('input', () => { clearTimeout(tb); tb = setTimeout(() => { filtros(); arvoreAt(true) }, 180) });
  $('ct-filt').onclick = e => { const b = e.target.closest('button'); if(!b) return;
    if(b.dataset.mod != null) at.mod = b.dataset.mod;
    else if(b.dataset.fx != null){ const i = +b.dataset.fx; at.faixas.has(i) ? at.faixas.delete(i) : at.faixas.add(i) }
    else if(b.dataset.limpa){ at.mod = ''; at.pico = ''; at.faixas.clear(); $('ct-busca').value = '' }
    filtros(); arvoreAt(true) };
  $('ct-filt').onchange = e => { if(e.target.id === 'ct-pico'){ at.pico = e.target.value; filtros(); arvoreAt(true) } };
  $('ct-tree').onclick = e => {
    const t = e.target.closest('[data-ab]');
    if(t){ const k = t.dataset.ab; at.aberto.has(k) ? at.aberto.delete(k) : at.aberto.add(k); arvoreAt(); return }
    if(e.target.closest('[data-fecha]')){ at.aberto.clear(); arvoreAt(); return }
    const b = e.target.closest('[data-i]'); if(!b) return; const x = INDICE[+b.dataset.i];
    st.sel = x; st.grau = String(x.p.gl || x.p.grade); $('ct-escolha').hidden = true;
    const B = cor(st.grau, x.boulder);
    $('ct-sel').innerHTML = `<div class="ct-ok" style="margin-top:8px;display:flex;gap:10px;align-items:center"><div style="flex:1">Selecionado: <b>${esc(x.p.name)}</b> <span class="ct-chip" style="background:${B.hex};color:${B.fg}">${esc(st.grau)}</span><br><span class="ct-hint">${esc(nomeSetor(x.setor))} › ${esc(x.x.label)}</span></div><button type="button" class="ct-btn gh" id="ct-troca">Trocar</button></div>`;
    /* duplicada: as outras linhas do mesmo croqui, por bloco ou setor */
    const grupos = new Map();
    INDICE.forEach(y => { if(y.setor !== x.setor || y === x) return; const k = y.x.label; if(!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(y) });
    $('ct-dup').checked = false;
    $('ct-dupsel').innerHTML = '<option value="">Escolha</option>' + [...grupos].map(([k, ys]) => `<optgroup label="${esc(k)}">${ys.map(y => `<option value="${y.i}">${y.p.n != null ? esc(y.p.n) + '. ' : ''}${esc(y.p.name)} (${esc(y.p.gl || y.p.grade)})</option>`).join('')}</optgroup>`).join('');
    $('ct-nome').value = x.p.name; novaFoto(); graus(); mostrar() };
  $('ct-sel').onclick = e => { if(!e.target.closest('#ct-troca')) return;
    st.sel = null; st.grau = ''; $('ct-sel').innerHTML = ''; $('ct-nome').value = ''; $('ct-escolha').hidden = false; novaFoto(); graus(); mostrar(); arvoreAt() };
  $('ct-gps').onclick = () => { if(!navigator.geolocation) return alert('Este aparelho não informa a localização.');
    $('ct-gps').textContent = 'Buscando…';
    navigator.geolocation.getCurrentPosition(p => { $('ct-coord').value = p.coords.latitude.toFixed(6) + ', ' + p.coords.longitude.toFixed(6); $('ct-gps').textContent = 'Usar minha localização'; checar() },
      () => { $('ct-gps').textContent = 'Usar minha localização'; alert('Não foi possível pegar a localização. Confira se o site tem permissão.') }, {enableHighAccuracy:true, timeout:15000}) };
  ['ct-nome', 'ct-bnome', 'ct-video', 'ct-coord', 'ct-prot', 'ct-top', 'ct-com', 'ct-num', 'ct-parte'].forEach(id => $(id).addEventListener('input', checar));
  $('ct-tem-parte').onchange = mostrar; $('ct-dup').onchange = mostrar; $('ct-dupsel').onchange = checar;
  $('ct-form').onsubmit = async e => {
    e.preventDefault(); if(faltas().length) return;
    const b = $('ct-env'), t = st.tipo;
    let dados = {tipo:t, email:u.email, nome:u.nome, aep:u.aep || '', comentario:v('ct-com').slice(0, 150)};
    if(t === 'atualizacao'){
      const x = st.sel, p = x.p, atual = String(p.gl || p.grade);
      Object.assign(dados, {setor:x.setor, setorNome:nomeSetor(x.setor), bloco:x.x.b.id, blocoNome:x.x.label, linhaId:p.id, nomeAtual:p.name, grauAtual:atual,
        nomeLinha:v('ct-nome') === p.name ? '' : v('ct-nome'), grau:st.grau === atual ? '' : st.grau});
      if($('ct-dup').checked && $('ct-dupsel').value){ const y = INDICE[+$('ct-dupsel').value];
        dados.duplicadaId = y.p.id; dados.duplicadaNome = (y.p.n != null ? y.p.n + '. ' : '') + y.p.name + ' (' + y.x.label + ')' }
    } else {
      const L = t === 'via' ? (st.d.sectors || []).map(s => ({id:s.id, label:s.name})) : blocos(st.d).map(x => ({id:x.b.id, label:x.label}));
      Object.assign(dados, {setor:st.setor, setorNome:nomeSetor(st.setor), bloco:ehNovo() ? '' : st.bloco,
        blocoNome:ehNovo() ? v('ct-bnome') : ((L.find(x => x.id === st.bloco) || {}).label || ''), nomeLinha:v('ct-nome'), grau:st.grau});
      if(t === 'via'){ dados.protecoes = (+v('ct-prot')) + '+' + v('ct-top'); dados.coords = coordFmt(v('ct-coord'));
        if($('ct-tem-parte').checked){ dados.numero = v('ct-num'); dados.parte = v('ct-parte') } }
      if(t === 'boulder'){ dados.video = v('ct-video'); dados.coords = coordFmt(v('ct-coord')) }
    }
    Object.assign(dados, foto.dados());
    b.disabled = true; b.textContent = 'Enviando…'; $('ct-msg').innerHTML = '';
    try{ const res = await enviar(dados);
      perfil(alvo, t, res && res.naFila ? MSG_FILA : '<div class="ct-ok"><b>Obrigado! Sua contribuição foi enviada.</b> A AEP vai revisar e, se aprovada, ela aparece sozinha no croqui digital.</div>');
      return;
    }catch(err){ $('ct-msg').innerHTML = `<div class="ct-err">${esc(err.message)}</div>` }
    b.textContent = 'Enviar para revisão'; checar();
  };
  aba(tipo0 || 'boulder');
  if(msg0){ $('ct-msg').innerHTML = msg0; $('ct-msg').scrollIntoView({block:'nearest'}) }
}

/* ---------- croqui digital: junta o aprovado e põe "Sugerir correção" em cada linha ---------- */
const guarda = document.querySelector('script[src*="croqui-guard.js"]');
if(guarda && guarda.dataset.mode !== 'static'){
  const setor = guarda.dataset.setor, pend = aprovadas(setor), fetch0 = window.fetch.bind(window);
  let DADOS = null;
  window.fetch = function(url, op){
    if(typeof url === 'string' && /(^|\/)croqui\.json(\?|$)/.test(url))
      return fetch0(url, op).then(r => !r.ok ? r : r.json().then(d => pend.then(it => { DADOS = juntar(d, it);
        return new Response(JSON.stringify(DADOS), {status:200, headers:{'Content-Type':'application/json'}}) })));
    return fetch0(url, op);
  };
  const u = sessao();
  if(u && u.aep){
    const por = () => document.querySelectorAll('li.p:not([data-ct])').forEach(li => { li.dataset.ct = 1;
      if(String(li.dataset.p).startsWith('ct-')) return;
      const nm = li.querySelector('.nm'); if(nm) nm.insertAdjacentHTML('beforeend', '<button type="button" class="ct-sug">Sugerir atualização</button>') });
    new MutationObserver(por).observe(document.documentElement, {childList:true, subtree:true});
    document.addEventListener('keydown', e => { if(e.target.closest && e.target.closest('.ct-sug')) e.stopPropagation() }, true);
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.ct-sug'); if(!b) return;
      e.stopPropagation(); e.preventDefault(); corrigir(b.closest('li.p').dataset.p) }, true);
  }
  function corrigir(id){
    if(!DADOS) return; const x = blocos(DADOS).find(x => x.b.problems.some(p => p.id === id)); if(!x) return;
    const p = x.b.problems.find(p => p.id === id), boulder = !!DADOS.blocks, atual = String(p.gl || p.grade);
    let grau = atual;
    const dl = document.createElement('dialog'); dl.className = 'ct-dlg';
    dl.innerHTML = `<form class="ct-f" method="dialog"><div><h3>Sugerir atualização</h3><div class="ct-hint">${esc(x.label)} · ${p.n != null ? esc(p.n) + '. ' : ''}${esc(p.name)} · ${esc(atual)}</div></div>
      <label><span>Nome correto</span><input type="text" id="cn" maxlength="80" value="${esc(p.name)}"></label>
      <div><span class="lab">Graduação correta</span><div class="ct-graus" id="cg"></div></div>
      <label><span>Comentário</span><textarea id="cc" maxlength="150" placeholder="Opcional (até 150 caracteres)"></textarea><div class="ct-cnt" id="ck"></div></label>
      <div class="ct-hint">Para enviar também uma foto com a linha, use Perfil › Contribuições ao croqui › Atualização.</div><div id="cm"></div>
      <div class="ct-acts"><button type="button" class="ct-btn gh" id="cx">Cancelar</button><button type="submit" class="ct-btn" id="ce" disabled>Enviar para revisão</button></div></form>`;
    document.body.appendChild(dl);
    const q = s => dl.querySelector(s), ok = () => q('#ce').disabled = q('#cn').value.trim() === p.name && grau === atual || !q('#cn').value.trim();
    seletorGrau(q('#cg'), boulder, grau, g => { grau = g; ok() }); contador(q('#cc'), q('#ck')); q('#cn').addEventListener('input', ok);
    q('#cx').onclick = () => dl.close(); dl.addEventListener('close', () => dl.remove());
    dl.addEventListener('click', e => { if(e.target === dl) dl.close() });
    q('form').onsubmit = async e => { e.preventDefault(); const b = q('#ce'), u = sessao(); b.disabled = true; b.textContent = 'Enviando…';
      const s = (D.sectors || []).find(s => s.id === setor), nn = q('#cn').value.trim();
      try{ const res = await enviar({tipo:'atualizacao', email:u.email, nome:u.nome, aep:u.aep || '', setor, setorNome:s ? s.nome : setor, bloco:x.b.id, blocoNome:x.label,
          linhaId:p.id, nomeAtual:p.name, grauAtual:atual, nomeLinha:nn === p.name ? '' : nn, grau:grau === atual ? '' : grau, comentario:q('#cc').value.trim().slice(0, 150)});
        q('#cm').innerHTML = res && res.naFila ? MSG_FILA : '<div class="ct-ok"><b>Obrigado!</b> A atualização vai para a revisão da AEP e, se aprovada, aparece no croqui.</div>';
        b.hidden = true; q('#cx').textContent = 'Fechar';
      }catch(err){ q('#cm').innerHTML = `<div class="ct-err">${esc(err.message)}</div>`; b.textContent = 'Enviar para revisão'; ok() } };
    dl.showModal();
  }
}

window.AEP_CONTRIB = {perfil, juntar, aprovadas, enviar, blocos};
})();
