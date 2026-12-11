/* AEP – script comum a todas as páginas.
   - monta cabeçalho (menu) e rodapé
   - login de PRÉ-VISUALIZAÇÃO (guardado só no navegador, sem servidor)
   - renderiza as páginas de pico (acesso, croquis, mapas)
   Todos os caminhos são relativos (data-root no <body>), então o site funciona
   no GitHub Pages, em subpasta, ou em qualquer outra hospedagem estática. */
(function(){
'use strict';
const D = window.AEP_DATA;
const ROOT = document.body.dataset.root || './';
const PAGE = document.body.dataset.page || '';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = (s, el=document) => el.querySelector(s);

/* ---------------- registro de cadastros/logins + e-mail de boas-vindas ----------------
   - no PC (http://localhost, serve.ps1): envia para /api/registro → planilha CSV e e-mail salvos numa pasta do PC
   - online: se AEP_DATA.config.registroUrl tiver a URL do Google Apps Script, envia para lá
     (o script grava na Planilha Google e manda o e-mail de boas-vindas). Ver ferramentas/LEIA-ME.md */
const Registro = {
  enviar(tipo, u){
    const ev = { quando:new Date().toISOString(), tipo, nome:u.nome, email:u.email, aep:u.aep||'',
                 acesso:u.aep?'associado':'e-mail', pagina:location.pathname };
    try{ const log=JSON.parse(localStorage.getItem('aep:log')||'[]'); log.push(ev); localStorage.setItem('aep:log', JSON.stringify(log.slice(-500))) }catch(e){}
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    const url = local ? ROOT+'api/registro' : ((D.config||{}).registroUrl||'');
    if(!url) return;
    const body = new Blob([JSON.stringify(ev)], {type:'text/plain;charset=utf-8'});
    if(!(navigator.sendBeacon && navigator.sendBeacon(url, body))) fetch(url,{method:'POST',body,mode:'no-cors',keepalive:true}).catch(()=>{});
  }
};

/* ---------------- autenticação (mock) ---------------- */
const Auth = {
  users(){ try{ return JSON.parse(localStorage.getItem('aep:users')||'{}') }catch(e){ return {} } },
  saveUsers(u){ localStorage.setItem('aep:users', JSON.stringify(u)) },
  current(){
    const e = localStorage.getItem('aep:session');
    if(e && this.users()[e]) return this.users()[e];
    return this.visitante();
  },
  /* visitante: só nome + e-mail, sem conta e sem registro; vê o site e baixa os croquis em PDF */
  visitante(){ try{ const v=JSON.parse(localStorage.getItem('aep:visitante')||'null'); return v&&v.email ? {...v, aep:'', visitante:true} : null }catch(e){ return null } },
  entrarVisitante({nome, email}){ localStorage.removeItem('aep:session'); localStorage.setItem('aep:visitante', JSON.stringify({nome:String(nome||'').trim(), email:String(email||'').trim().toLowerCase()})) },
  isMember(u){ u = u===undefined ? this.current() : u; return !!(u && u.aep) },
  login({nome, email, aep, venc, plano, cidade, nascimento, status}){
    email = String(email||'').trim().toLowerCase();
    const us = this.users();
    const novo = !us[email], prev = us[email] || {};
    us[email] = { ...prev, email, nome: (nome||prev.nome||email.split('@')[0]).trim(), aep: status ? (status==='ok' ? String(aep||'').trim() : '') : ((aep||'').trim() || prev.aep || ''),
                  venc: venc!==undefined ? venc : (prev.venc||''), plano: plano || prev.plano || '', cidade: cidade || prev.cidade || '', nascimento: nascimento || prev.nascimento || '', status: status || prev.status || '', desde: prev.desde || new Date().toISOString().slice(0,10) };
    this.saveUsers(us); localStorage.setItem('aep:session', email); localStorage.removeItem('aep:visitante');
    Registro.enviar(novo ? 'cadastro' : 'login', us[email]);
    return us[email];
  },
  update(patch){ const u=this.current(); if(!u) return;
    if(u.visitante){ const {visitante,aep,...v}={...u,...patch}; localStorage.setItem('aep:visitante', JSON.stringify(v)); return }
    const us=this.users(); us[u.email]={...u,...patch}; this.saveUsers(us); },
  logout(){ localStorage.removeItem('aep:session'); localStorage.removeItem('aep:visitante') },
  /* "0123", "aep 0123", "AEP-0123" → "AEP-0123" */
  normAep(n){ const m=String(n||'').trim().match(/^(?:AEP[-\s]?)?(\d{3,6})$/i); return m ? 'AEP-'+m[1] : '' },
  /* formato válido E (se houver lista em data.js) número presente na lista de associados */
  validAep(n){ const a=this.normAep(n); if(!a) return false; const L=D.associados||[]; return !L.length || L.includes(a) },
  /* um número AEP só vale para um usuário: devolve o e-mail de quem já usa este número (neste navegador) */
  donoAep(n, email){ const a=this.normAep(n), us=this.users(); return Object.keys(us).find(e => e!==String(email||'').toLowerCase() && us[e].aep===a) || '' },
  /* confere nome/e-mail/número com a lista de associados.
     PC (serve.ps1): /api/acesso lê a lista privada e salva o e-mail na pasta de registros.
     Online: config.acessoUrl (Google Apps Script) faz o mesmo e envia o e-mail de verdade.
     Sem nenhum dos dois: só confere o formato e a lista de data.js (pré-visualização). */
  async verificar(d){
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    /* Apps Script configurado → vale também no PC (envia e-mail de verdade); senão, no PC, o serve.ps1 */
    const url = (D.config||{}).acessoUrl || (local ? ROOT+'api/acesso' : '');
    if(url){
      try{ const r = await fetch(url,{method:'POST',body:JSON.stringify(d),headers:{'Content-Type':'text/plain;charset=utf-8'}}); if(r.ok) return await r.json() }catch(e){}
      return { status:'erro' };
    }
    const a=this.normAep(d.aep); return a && this.validAep(a) ? { status:'ok', aep:a } : { status:'nao-associado', semEnvio:true };
  },
  /* sessão aberta sem número AEP ou sem vencimento (ex.: a lista estava inacessível na hora do login):
     confere de novo em silêncio e, se o associado estiver em dia, completa a sessão e recarrega a página uma vez */
  async refresh(){
    const u=this.current(); if(!u || u.visitante) return;
    if(sessionStorage.getItem('aep:refresh')===u.email) return; sessionStorage.setItem('aep:refresh', u.email);
    /* silencioso: só confere (sem e-mail e sem nova linha na planilha) */
    const r=await this.verificar({nome:u.nome, email:u.email, silencioso:true});
    if(!r || r.status==='erro') return;
    const aep = r.status==='ok' ? (r.aep||u.aep) : '';
    if(aep!==(u.aep||'') || (r.venc||'')!==(u.venc||'') || r.status!==u.status){
      this.update({aep, venc:r.venc||'', plano:r.plano||'', status:r.status});
      if(!!aep !== !!u.aep) location.reload();
    }
  },
  /* chave onde o croqui ao vivo guarda as marcações deste usuário */
  prefix(u){ u = u || this.current(); return u ? 'aep:'+u.email+':' : '' }
};
window.AEP_AUTH = Auth;

/* ---------------- envios (cadena / pegão) por usuário ---------------- */
const Sends = {
  forUser(u, sector){
    try{ return JSON.parse(localStorage.getItem(Auth.prefix(u)+sector.lk)||'{}')||{} }catch(e){ return {} }
  },
  cache:{},
  async croqui(sector){
    if(this.cache[sector.id]) return this.cache[sector.id];
    const r = await fetch(ROOT+'croquis/'+sector.id+'/croqui.json'); const j = await r.json();
    /* boulder: j.blocks/j.groups; esportiva: j.sectors[].blocks[] */
    const blocks = (j.blocks||[]).concat(j.groups||[]).map(b=>[b.name,b])
      .concat((j.sectors||[]).flatMap(s=>(s.blocks||[]).map(b=>[s.name+' · '+b.name,b])));
    const all = blocks.flatMap(([nm,b])=>(b.problems||[]).map(p=>({...p, bloco:nm})));
    return this.cache[sector.id] = { data:j, problems:all, byId:Object.fromEntries(all.map(p=>[p.id,p])) };
  }
};
window.AEP_SENDS = Sends;
const gnum = g => parseInt(String(g).replace(/^V/i,''),10)||0;
/* faixa de cor: V (boulder) ou escala brasileira (esportiva). Projeto/sem grau → null */
const band = g => { const s=String(g||'').trim();
  if(/^V\d/i.test(s)){ const n=gnum(s); return D.grades.find(b=>n>=b.lo&&n<=b.hi) }
  const m=s.match(/^(\d+)/); if(!m) return null; const n=+m[1];
  return D.grades[n<=6?0:n>=10?4:n-6] };
window.AEP_UTIL = { esc, gnum, band, ROOT };

/* ---------------- avatar e anuidade ---------------- */
function avatarHtml(u, size){
  const st = size ? ` style="width:${size}px;height:${size}px;font-size:${Math.round(size*.44)}px"` : '';
  return u.foto ? `<img class="avatar" src="${u.foto}" alt=""${st}>` : `<span class="avatar"${st}>${esc((u.nome||'?')[0].toUpperCase())}</span>`;
}
/* Vencimentos vêm de dados/anuidades.csv (numero;nome;vencimento dd/mm/aaaa), mantido pela secretaria. */
async function anuidade(aep, u){
  const hoje = new Date(); hoje.setHours(0,0,0,0);
  if(u && u.plano==='mensal') return { mensal:true };
  if(u && /^\d{4}-\d{2}-\d{2}$/.test(u.venc||'')){ const [y,mo,da]=u.venc.split('-').map(Number), d=new Date(y,mo-1,da); return { data:d, dias:Math.round((d-hoje)/864e5) } }
  try{
    const r = await fetch(ROOT+'dados/anuidades.csv?v='+Date.now()); if(!r.ok) return null;
    const lines = (await r.text()).replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim());
    const sep = lines[0].includes(';') ? ';' : ',';
    const head = lines[0].toLowerCase().split(sep).map(s=>s.trim());
    const iN = head.indexOf('numero'), iV = head.indexOf('vencimento');
    for(const l of lines.slice(1)){
      const c = l.split(sep).map(s=>s.trim());
      if(Auth.normAep(c[iN]) !== Auth.normAep(aep)) continue;
      const m = (c[iV]||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) || (c[iV]||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if(!m) return null;
      const d = m[0].includes('/') ? new Date(+m[3], m[2]-1, +m[1]) : new Date(+m[1], m[2]-1, +m[3]);
      const hoje = new Date(); hoje.setHours(0,0,0,0);
      return { data:d, dias: Math.round((d-hoje)/864e5) };
    }
  }catch(e){}
  return null;
}
window.AEP_CONTA = { avatarHtml, anuidade };

/* ---------------- menu ---------------- */
const pk = D.picos;
/* "áreas" = páginas de pico. O PEP é dividido em Boulders e Três Picos (picos[].subs). */
const AREAS = pk.flatMap(p => p.subs
  ? p.subs.map(s => ({...p, ...s, id:p.id+'-'+s.id, pico:p.id, titulo:p.sigla+' · '+s.nome, aba:p.sigla+' '+s.nome, parent:p}))
  : [{...p, pico:p.id, titulo:p.nome, aba:p.sigla}]);
/* foto de cada pico: assets/img/picos/<id da área>.jpg (usada na home, em Picos e atrás do título) */
AREAS.forEach(a => a.foto = 'assets/img/picos/'+a.id+'.jpg');
const secsOf = a => D.sectors.filter(s => a.setores ? a.setores.includes(s.id) : s.pico===a.pico);
/* uma página por pico: Orientações e Acesso e, logo abaixo, os Croquis (Marcelo, 11/12/2026) */
const areaHref = id => 'picos/acesso/'+id+'.html';
window.AEP_AREAS = { list:AREAS, secsOf };
const NAV = [
  { t:'AEP', id:'aep', items:[
    ['Conheça a AEP','aep/index.html'], ['Estatuto','aep/estatuto.html'],
    ['Código de Ética','aep/codigo-de-etica.html'], ['Perguntas Frequentes (FAQ)','aep/faq.html'] ]},
  { t:'Área do Associado', id:'associado', items:[
    ['Como ser Associado','associado/index.html'], ['Taxas','associado/taxas.html'],
    ['Perguntas Frequentes (FAQ)','associado/faq.html'] ]},
  /* Picos por região; cada pico é um link direto para a sua página */
  { t:'Picos', id:'picos', mega:[
    ...(D.regioes || [{nome:'Picos', areas:AREAS.map(a=>a.id)}]).map(r => ({ h:r.nome,
      areas: r.areas.map(id => AREAS.find(a=>a.id===id)).filter(Boolean).map(a => ({ id:a.id, t:a.parent?a.parent.sigla+' '+a.nome:(a.rotulo||a.nome), href:areaHref(a.id) })) })),
    { h:'Análises', hover:true, items: [['Associados x não associados','picos/analises/index.html#usuarios'], ['Registro de cadenas por pico','picos/analises/index.html#cadenas']] }
  ]}
];
const here = location.pathname.replace(/\\/g,'/');
const isCur = href => here.endsWith('/'+href.split('#')[0]) || (href.endsWith('index.html') && here.endsWith('/'+href.replace('index.html','')));

function header(){
  const u = Auth.current();
  const link = ([t,h,locked]) => `<a href="${ROOT+h}"${isCur(h)?' aria-current="page"':''}>${esc(t)}${locked&&!u?'<span class="lock">login</span>':''}</a>`;
  const li = n => {
    const active = PAGE.startsWith(n.id);
    const area = a => `<div class="ar">${link([a.t, a.href])}</div>`;
    const col = c => c.hover
      ? `<div class="col hov"><button class="art h4" aria-expanded="false">${esc(c.h)} <span class="car" aria-hidden="true"></span></button><div class="arl">${c.items.map(link).join('')}</div></div>`
      : `<div class="col"><h4>${esc(c.h)}</h4>${c.areas.map(area).join('')}</div>`;
    const dd = n.mega
      ? `<div class="dd mega" role="menu">${n.mega.map(col).join('')}</div>`
      : `<div class="dd" role="menu">${n.items.map(link).join('')}</div>`;
    return `<li><button class="top" aria-expanded="false"${active?' aria-current="page"':''}>${esc(n.t)} <span class="car" aria-hidden="true"></span></button>${dd}</li>`;
  };
  const acct = u
    ? `<li class="acct"><button class="top" aria-expanded="false">${avatarHtml(u)}${esc(u.nome.split(' ')[0])} <span class="car" aria-hidden="true"></span></button>
        <div class="dd"><div class="small mute" style="padding:6px 12px">${Auth.isMember(u)?'Associado AEP nº '+esc(u.aep):(u.status==='vencido'?'Anuidade vencida (só PDFs)':u.status==='vencendo'?'Anuidade vencendo (só PDFs)':'Acesso aos PDFs')}</div>
        <a href="${ROOT}conta/perfil.html">Perfil</a><a href="${ROOT}conta/analises.html">Minhas análises</a><a href="#" data-logout>Sair</a></div></li>`
    : `<li class="acct"><a class="top" href="${ROOT}conta/login.html">Entrar</a></li>`;
  const h = document.createElement('header'); h.className='site-h';
  h.innerHTML = `<div class="wrap"><a class="brand" href="${ROOT}index.html"><img src="${ROOT}assets/img/logo.png" alt=""><div><b>AEP</b><span>Associação de Escalada do Planalto Central</span></div></a>
    <button class="burger" aria-label="Abrir menu" aria-expanded="false">☰</button>
    <ul class="nav"><li><a class="top" href="${ROOT}index.html"${PAGE==='home'?' aria-current="page"':''}>Início</a></li>${NAV.map(li).join('')}${acct}</ul></div>`;
  document.body.prepend(h);
  const closeAll = except => h.querySelectorAll('.nav>li.open').forEach(x=>{ if(x!==except){x.classList.remove('open'); x.querySelector('.top')?.setAttribute('aria-expanded','false')} });
  h.addEventListener('click', e=>{
    const at = e.target.closest('button.art');
    if(at){ const w=at.parentElement, o=w.classList.toggle('open'); at.setAttribute('aria-expanded',o); return }
    const b = e.target.closest('button.top');
    if(b){ const li=b.parentElement; closeAll(li); const o = (Date.now()-(li._hov||0)<600) ? li.classList.add('open')||true : li.classList.toggle('open'); b.setAttribute('aria-expanded',o); return }
    if(e.target.closest('.burger')){ const o=h.classList.toggle('menu'); e.target.closest('.burger').setAttribute('aria-expanded',o); return }
    if(e.target.closest('[data-logout]')){ e.preventDefault(); Auth.logout(); location.href=ROOT+'index.html' }
  });
  document.addEventListener('click', e=>{ if(!h.contains(e.target)) closeAll() });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeAll() });
  if(matchMedia('(hover:hover)').matches){
    h.querySelectorAll('.nav>li').forEach(li=>{ if(!li.querySelector('.dd')) return;
      /* abre ao passar o mouse; fecha só depois de uma pequena pausa, para dar tempo de chegar ao submenu */
      li.addEventListener('mouseenter',()=>{ if(innerWidth>980){ clearTimeout(li._t); if(!li.classList.contains('open')){ closeAll(li); li.classList.add('open'); li._hov=Date.now() } } });
      li.addEventListener('mouseleave',()=>{ if(innerWidth>980){ li._t=setTimeout(()=>{ li.classList.remove('open'); li._hov=0; li.querySelector('.top')?.setAttribute('aria-expanded','false') },450) } }); });
    /* Análises: abre ao passar o mouse */
    h.querySelectorAll('.col.hov').forEach(c=>{
      c.addEventListener('mouseenter',()=>{ if(innerWidth>980){ c.classList.add('open'); c.querySelector('.art').setAttribute('aria-expanded','true') } });
      c.addEventListener('mouseleave',()=>{ if(innerWidth>980){ c.classList.remove('open'); c.querySelector('.art').setAttribute('aria-expanded','false') } }); });
  }
}
function footer(){
  const f=document.createElement('footer'); f.className='site-f';
  f.innerHTML = `<div class="wrap">
    <div><a class="brand" href="${ROOT}index.html" style="color:#fff"><img src="${ROOT}assets/img/logo.png" alt="" style="background:#fff;border-radius:8px;padding:3px"><div><b>AEP</b></div></a>
      <p class="small" style="margin-top:12px">Associação de Escalada do Planalto Central. Brasília – DF.</p></div>
    <div><h4>AEP</h4><ul>${NAV[0].items.map(([t,h])=>`<li><a href="${ROOT+h}">${esc(t)}</a></li>`).join('')}</ul></div>
    <div><h4>Associado</h4><ul>${NAV[1].items.map(([t,h])=>`<li><a href="${ROOT+h}">${esc(t)}</a></li>`).join('')}</ul></div>
    <div><h4>Picos</h4><ul>${(D.regioes||[]).flatMap(r=>r.areas).map(id=>AREAS.find(a=>a.id===id)).filter(Boolean).map(a=>`<li><a href="${ROOT}picos/acesso/${a.id}.html">${esc(a.aba)}</a></li>`).join('')}</ul></div>
    <div class="base">© ${new Date().getFullYear()} AEP. Pré-visualização do site: o login e as análises funcionam só neste navegador.</div></div>`;
  document.body.append(f);
}

/* ---------------- páginas de pico (Orientações e Acesso / Croquis) ---------------- */
const KIND = { acesso:'Orientações e Acesso', croquis:'Croquis' };
function picoPage(){
  const kind = document.body.dataset.kind, id = document.body.dataset.pico;
  const p = AREAS.find(x=>x.id===id); if(!p) return;
  /* endereço antigo picos/croquis/<id>.html: vai para a página única, já na parte dos croquis */
  if(kind==='croquis'){ location.replace(ROOT+areaHref(id)+'#croquis'); return }
  document.title = `${p.titulo} · Picos · AEP`;
  const head = `<section class="page-h photo" style="--foto:url('${ROOT+p.foto}')"><div class="wrap"><div class="crumbs"><a href="${ROOT}picos/index.html">Picos</a> › ${esc(p.parent?p.parent.sigla+' › '+p.nome:p.sigla)}</div>
    <h1>${esc(p.titulo)}</h1><p class="mute" style="margin:0">${esc(p.local)} · ${esc(p.estilo)}</p></div></section>`;
  let body='';
  {
    const m=p.mapa;
    const map = m ? `<iframe class="mapframe" title="Mapa de ${esc(p.titulo)}" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${m.lon-.08},${m.lat-.05},${m.lon+.08},${m.lat+.05}&layer=mapnik&marker=${m.lat},${m.lon}"></iframe>
      <div class="row" style="margin-top:12px"><a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lon}">Abrir no Google Maps</a><span class="small mute">${m.lat.toFixed(4)}, ${m.lon.toFixed(4)}${m.aprox?' · localização aproximada':''}</span></div>`
      : `<div class="placeholder" style="min-height:240px;display:grid;place-items:center;text-align:center"><div><h3>Mapa em preparação</h3><p>Coordenadas ainda não cadastradas.</p></div></div>`;
    body = `<h2 style="margin-top:0">Orientações e Acesso</h2>${p.placeholder?'<div class="notice warn"><b>Texto provisório.</b> As orientações abaixo são um rascunho e serão revisadas pela diretoria da AEP.</div>':''}
      <div class="grid two"><div class="card"><h3>Como chegar</h3>${p.acesso&&p.acesso.length?`<ol>${p.acesso.map(a=>`<li>${esc(a)}</li>`).join('')}</ol>`:'<div class="placeholder">Orientações de acesso em preparação: ponto de partida, estacionamento, trilha e tempo de caminhada.</div>'}
        <p class="small mute">Distância: ${esc(p.distancia)}</p></div>
      <div class="card"><h3>Localização</h3>${map}</div></div>
      <div class="card" style="margin-top:22px"><h3>Boas práticas</h3><ul>
        <li>Ande só nas trilhas existentes e estacione fora da vegetação.</li><li>Leve todo o lixo embora, inclusive orgânico.</li>
        <li>Escove as agarras e as marcas de magnésio.</li><li>Cheque a base: cuidado com cobras, aranhas e escorpiões.</li>
        <li>Respeite moradores, proprietários e as regras das unidades de conservação.</li></ul></div>
`;
  }
  body += `<h2 id="croquis" style="margin-top:40px;scroll-margin-top:90px">Croquis</h2>` + croquisBody(p);
  $('#main').innerHTML = head + `<div class="section"><div class="wrap">${body}</div></div>`;
  if(location.hash==='#croquis') document.getElementById('croquis').scrollIntoView();
}
function croquisBody(p){
  const u=Auth.current(), mem=Auth.isMember(u), secs=secsOf(p);
  const next = encodeURIComponent(location.pathname.split('/').slice(-3).join('/'));
  let gate='';
  if(!u) gate = `<div class="notice"><b>Entre para abrir os croquis.</b> Basta nome, e-mail, cidade/país e data de nascimento: todos baixam os croquis originais em PDF, e o associado com a anuidade em dia também abre o croqui digital de cada setor, onde marca cadenas e pegões e acompanha suas análises.<div class="row" style="margin-top:12px"><a class="btn" href="${ROOT}conta/login.html?next=${next}">Entrar</a></div></div>`;
  else if(!mem) gate = `<div class="notice">${u.status==='vencido'||u.status==='vencendo'?`Sua anuidade ${u.status==='vencido'?'está vencida':'está vencendo'}: os croquis em PDF estão liberados; o croqui digital volta com a renovação. <a href="${ROOT}conta/perfil.html">Ver anuidade</a>`:`Os croquis em PDF estão liberados para baixar. O croqui digital (marcar cadenas e ver análises) é exclusivo para associados com a anuidade em dia. <a href="${ROOT}associado/index.html">Como se associar</a>`}</div>`;
  else gate = `<div class="notice">Associado AEP nº ${esc(u.aep)}: croquis digitais e PDFs liberados. Suas marcações aparecem em <a href="${ROOT}conta/analises.html">Minhas análises</a>.</div>`;
  const pdfUrl = f => ROOT+'croquis/pdf/'+encodeURIComponent(f);
  /* caixa 'Croquis originais (PDF)' removida a pedido do Marcelo (09/12/2026); cada setor mantém o botão Baixar PDF */
  const pdfs = '' && (p.pdfs||[]).length ? `<div class="card" style="margin-top:22px"><h3 style="margin-top:0">Croquis originais (PDF)</h3><p class="small mute">Os arquivos originais, sem alteração, para baixar, ler e imprimir.</p><ul class="clean">${p.pdfs.map(([t,f])=>`<li>${u?`<a href="${pdfUrl(f)}" download>⬇ ${esc(t)}</a>`:`<span class="mute">🔒 ${esc(t)}</span>`}</li>`).join('')}</ul>${u?'':`<a class="btn" href="${ROOT}conta/login.html?next=${next}">Entrar para baixar</a>`}</div>` : '';
  if(!secs.length) return gate + `<div class="placeholder" style="min-height:220px;display:grid;place-items:center;text-align:center;margin-top:22px"><div><h3>Croqui digital em preparação</h3><p>O croqui de ${esc(p.titulo)} ainda está sendo digitalizado.</p></div></div>`;
  const lg=`<div class="legend" style="margin:0 0 18px">${D.grades.map(g=>`<span><span class="sw" style="background:${g.c}"></span>${g.l}</span>`).join('')}<span><span class="sw" style="background:var(--cad)"></span>Cadena</span><span><span class="sw" style="background:var(--peg)"></span>Pegão</span></div>`;
  return gate + lg + `<div class="grid">${secs.map(s=>{
    const base=ROOT+'croquis/'+s.id+'/';
    const lv = mem ? `<a class="btn" href="${base}live.html">Abrir croqui</a>` : `<span class="btn off" title="Exclusivo para associados AEP">Abrir croqui 🔒</span>`;
    const st = !s.pdf ? '' : u ? `<a class="btn ghost" href="${pdfUrl(s.pdf)}" download title="Baixar o croqui original em PDF">Baixar PDF</a>` : `<a class="btn off" href="${ROOT}conta/login.html?next=${next}" title="Faça login">Baixar PDF 🔒</a>`;
    return `<div class="card sector"><div class="thumb" style="background-image:url('${base+s.thumb}')"></div><div><h3>${esc(s.nome)}</h3>${s.area?`<p class="small mute" style="margin:0">${esc(s.area)}</p>`:''}</div><div class="acts">${lv}${st}</div></div>`}).join('')}</div>`;
}
/* ---------------- tooltip simples para gráficos ---------------- */
function tooltips(){
  let tip=null;
  document.addEventListener('pointerover',e=>{const el=e.target.closest('[data-tip]'); if(!el) return;
    tip=tip||Object.assign(document.createElement('div'),{className:'tip'}); tip.textContent=el.dataset.tip; document.body.append(tip);
    const r=el.getBoundingClientRect(); tip.style.left=(r.left+r.width/2)+'px'; tip.style.top=r.top+'px'});
  document.addEventListener('pointerout',e=>{ if(tip && e.target.closest('[data-tip]')) tip.remove() });
}

/* ---------------- site aberto com dois cliques (file://) ----------------
   Sem o servidor local não há conferência do login, vencimento da anuidade nem número de associados,
   e o login salvo fica em outro "endereço" do navegador. Se o servidor estiver ligado, vai para a mesma
   página em http://localhost:8080; se não, mostra um aviso com o que fazer. */
function servidorLocal(){
  if(location.protocol!=='file:') return;
  const base=new URL(ROOT, location.href).href, rel=location.href.startsWith(base) ? location.href.slice(base.length) : '';
  const alvo='http://localhost:8080/'+rel;
  fetch('http://localhost:8080/dados/associados-resumo.json?v='+Date.now(),{mode:'no-cors',cache:'no-store'})
    .then(()=>location.replace(alvo))
    .catch(()=>{ const b=document.createElement('div'); b.className='aviso-servidor';
      b.innerHTML='<b>O site foi aberto direto do arquivo e o servidor local está desligado.</b> Assim o Entrar não confere a lista de associados, o perfil fica sem o vencimento da anuidade e o número de associados não aparece. Abra pelo atalho <b>Abrir site AEP</b> (na pasta do site): ele liga o servidor e abre <a href="'+alvo+'">localhost:8080</a>.';
      document.body.prepend(b) });
}
servidorLocal();
header(); footer(); tooltips(); Auth.refresh();
if(document.body.dataset.kind) picoPage();
document.dispatchEvent(new CustomEvent('aep:ready'));
})();
