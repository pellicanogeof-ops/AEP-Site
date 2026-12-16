/* AEP – envia as cadenas e pegões de cada associado para o Google Apps Script (Marcelo, 14/12/2026).
   A página AEP › Análises soma as marcações de TODOS os associados lendo o script (?analises=1).

   Como funciona (simples e à prova de sinal ruim):
   - O croqui digital continua guardando as marcações no celular (localStorage, uma chave por croqui).
   - Este arquivo guarda também uma "foto" do que o servidor já recebeu (aep:<email>:marcas-env).
   - Sincronizar = comparar as marcações atuais com essa foto e mandar só a diferença
     (marcou, trocou cadena ↔ pegão, ou desmarcou). Só depois que o servidor confirma, a foto é atualizada.
   - Sem sinal nada se perde: a diferença continua lá e sai sozinha quando a internet volta
     (ao abrir qualquer página, no evento "online" e 2 s depois de cada toque no croqui).
   - Na primeira vez, as marcações antigas do celular sobem todas de uma vez.
   Injetado por assets/js/offline.js em todas as páginas.  window.AEP_MARCAS = { sincronizar, pendentes } */
(function(){
if(window.AEP_MARCAS) return;
const D = () => window.AEP_DATA || {};
const API = () => (D().config || {}).acessoUrl || '';
const SUF = '-sends-v1';
const ROOT = ((document.currentScript || {}).src || '').replace(/assets\/js\/marcas\.js.*$/, '');
/* nome do croqui e, de cada linha, nome, grau e bloco/setor: vão junto para a planilha "AEP – Marcações" ficar legível */
const CQ = {};
function infoCroqui(lk){
  const s = (D().sectors || []).find(x => x.lk === lk);
  if(!s || !ROOT) return Promise.resolve({nome:'', m:{}});
  return CQ[lk] = CQ[lk] || (async () => {
    const m = {};
    try{
      const j = await (await fetch(ROOT + 'croquis/' + s.id + '/croqui.json')).json();
      const pega = (b, nb) => (b.problems || []).forEach(p => m[p.id] = {n:(p.n != null ? p.n + '. ' : '') + (p.name || ''), g:p.grade || '', b:nb});
      (j.blocks || []).concat(j.groups || []).forEach(b => pega(b, b.name || ''));
      (j.sectors || []).forEach(se => (se.blocks || []).forEach(b => pega(b, se.name + (b.name && b.name !== se.name ? ' · ' + b.name : ''))));
    }catch(e){}
    return {nome:s.nome, m};
  })();
}

function usuario(){
  try{ const e = localStorage.getItem('aep:session'); if(!e) return null;
    const u = (JSON.parse(localStorage.getItem('aep:users') || '{}'))[e]; return u && u.email ? u : null }catch(e){ return null }
}
const ler = k => { try{ return JSON.parse(localStorage.getItem(k) || 'null') }catch(e){ return null } };
const chaveEnv = u => 'aep:' + u.email + ':marcas-env';
const valor = v => v && (v.s === 'cadena' || v.s === 'pegao') ? v.s + '|' + (v.at || '') : '';

/* todas as marcações deste usuário neste celular: {lk: {id: 'cadena|2026-12-14'}} */
function atuais(u){
  const pre = 'aep:' + u.email + ':', out = {};
  const lks = new Set((D().sectors || []).map(s => s.lk));
  for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i);
    if(k && k.startsWith(pre) && k.endsWith(SUF)) lks.add(k.slice(pre.length)) }
  lks.forEach(lk => { const S = ler(pre + lk) || {}, m = {};
    for(const [id, v] of Object.entries(S)){ const x = valor(v); if(x) m[id] = x }
    if(Object.keys(m).length) out[lk] = m });
  return out;
}
/* diferença entre o celular e o que o servidor já tem */
function diferenca(u){
  const agora = atuais(u), env = ler(chaveEnv(u)) || {}, itens = [];
  new Set([...Object.keys(agora), ...Object.keys(env)]).forEach(lk => {
    const a = agora[lk] || {}, e = env[lk] || {};
    new Set([...Object.keys(a), ...Object.keys(e)]).forEach(id => {
      if((a[id] || '') === (e[id] || '')) return;
      const [s, at] = (a[id] || '|').split('|');
      itens.push({lk, id, s, at, v:a[id] || ''});
    });
  });
  return itens;
}
function pendentes(){ const u = usuario(); return u ? diferenca(u).length : 0 }

/* traz as marcações deste associado que estão no servidor (feitas em outro aparelho, no app ou no site).
   Junta em 3 vias, com a "foto" do que já foi enviado como base:
   - linha que NÃO mudou neste aparelho desde o último envio → fica como está no servidor (marcada, trocada ou desmarcada em outro lugar);
   - linha que mudou aqui e ainda não subiu → vale a daqui (sobe em seguida). */
async function baixar(u, url){
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
  let j;
  try{
    const r = await fetch(url, {method:'POST', signal:ctl.signal, headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({acao:'minhas', aep:u.aep || '', email:u.email})});
    j = await r.json();
  } finally { clearTimeout(t) }
  if(!j || !j.ok || !Array.isArray(j.itens)) return 0;   // script antigo ou não associado: só envia
  const pre = 'aep:' + u.email + ':', env = ler(chaveEnv(u)) || {}, remoto = {};
  /* proteção: servidor vazio mas este aparelho já tinha enviado marcações → não apaga nada daqui (planilha trocada ou com problema) */
  if(!j.itens.length && Object.keys(env).length) return 0;
  j.itens.forEach(([lk, id, s, at]) => { (remoto[lk] = remoto[lk] || {})[id] = s + '|' + (at || '') });
  const agora = atuais(u);
  let mudou = 0;
  new Set([...Object.keys(remoto), ...Object.keys(env), ...Object.keys(agora)]).forEach(lk => {
    const R = remoto[lk] || {}, E = env[lk] || {}, A = agora[lk] || {};
    let S = null, novoE = {};
    new Set([...Object.keys(R), ...Object.keys(E), ...Object.keys(A)]).forEach(id => {
      const r = R[id] || '', e = E[id] || '', a = A[id] || '';
      if(a === e){                       // não mudou aqui: segue o servidor
        if(r !== a){ S = S || (ler(pre + lk) || {}); if(r){ const [s, at] = r.split('|'); S[id] = {s, at} } else delete S[id]; mudou++ }
        if(r) novoE[id] = r;
      } else if(a === r){ if(r) novoE[id] = r }   // mudou aqui do mesmo jeito que no servidor
      else if(e) novoE[id] = e;           // mudou aqui: base antiga, a diferença sobe depois
    });
    if(S) setItem.call(localStorage, pre + lk, JSON.stringify(S));
    if(Object.keys(novoE).length) env[lk] = novoE; else delete env[lk];
  });
  setItem.call(localStorage, chaveEnv(u), JSON.stringify(env));
  if(mudou){
    document.dispatchEvent(new CustomEvent('aep:marcas-baixadas', {detail:{mudou}}));
    /* páginas que já desenharam as marcações (Minhas análises, Perfil): recarrega uma vez.
       O croqui digital não recarrega mais (16/12/2026): ele ouve "aep:marcas-baixadas" e redesenha os botões na hora. */
    const k = 'aep:marcas-recarregou:' + location.pathname;
    if(/conta\/(analises|perfil)\.html/.test(location.pathname) && !sessionStorage.getItem(k)){
      sessionStorage.setItem(k, '1'); location.reload() }
  }
  return mudou;
}

let rodando = null;
async function sincronizar(puxar){
  if(rodando) return rodando;
  /* await antes de tudo: sem ele, um retorno imediato limparia 'rodando' antes de ser preenchido e travaria as próximas */
  const p = rodando = (async () => {
    await null;
    try{
      const u = usuario(), url = API();
      if(!u || !url || !navigator.onLine) return {ok:false};
      if(sessionStorage.getItem('aep:marcas-recusado') === u.email) return {ok:false};
      if(puxar === true) try{ await baixar(u, url) }catch(e){}
      let itens = diferenca(u);
      /* uma vez por aparelho (15/12/2026): reenvia todas as marcações com nome, grau e bloco para a planilha nova "AEP – Marcações" */
      const kNomes = 'aep:' + u.email + ':marcas-nomes';
      if(!localStorage.getItem(kNomes)){
        const A = atuais(u), ja = new Set(itens.map(x => x.lk + '|' + x.id));
        Object.keys(A).forEach(lk => Object.keys(A[lk]).forEach(id => { if(ja.has(lk + '|' + id)) return; const [s, at] = A[lk][id].split('|'); itens.push({lk, id, s, at, v:A[lk][id]}) }));
      }
      if(!itens.length) return {ok:true, enviadas:0};
      let n = 0, v2 = false;
      for(let i = 0; i < itens.length; i += 400){
        const lote = itens.slice(i, i + 400);
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
        let j;
        try{
          const r = await fetch(url, {method:'POST', signal:ctl.signal, headers:{'Content-Type':'text/plain;charset=utf-8'},
            body:JSON.stringify({acao:'marcas', aep:u.aep || '', email:u.email, itens:await Promise.all(lote.map(async ({lk, id, s, at}) => { const I = await infoCroqui(lk), L = I.m[id] || {}; return {lk, id, s, at, croqui:I.nome, nome:L.n || '', grau:L.g || '', bloco:L.b || ''} }))})});
          j = await r.json();
        } finally { clearTimeout(t) }
        if(!j || !j.ok){
          /* nem o número nem o e-mail são de associado, ou script antigo: tenta de novo só na próxima sessão */
          sessionStorage.setItem('aep:marcas-recusado', u.email);
          return {ok:false, erro:j && j.erro};
        }
        v2 = v2 || j.v >= 2;
        const env = ler(chaveEnv(u)) || {};
        lote.forEach(x => { const m = env[x.lk] = env[x.lk] || {}; if(x.v) m[x.id] = x.v; else delete m[x.id]; if(!Object.keys(m).length) delete env[x.lk] });
        localStorage.setItem(chaveEnv(u), JSON.stringify(env));
        n += lote.length;
      }
      if(v2) setItem.call(localStorage, kNomes, '1');
      document.dispatchEvent(new CustomEvent('aep:marcas', {detail:{enviadas:n}}));
      return {ok:true, enviadas:n};
    }catch(e){ return {ok:false, rede:true} }
  })();
  try{ return await p } finally { if(rodando === p) rodando = null }
}

/* o croqui digital salva com localStorage.setItem(...-sends-v1): 2 s depois de cada toque, sincroniza */
let espera;
const setItem = Storage.prototype.setItem;
Storage.prototype.setItem = function(k, v){
  setItem.call(this, k, v);
  if(this === localStorage && typeof k === 'string' && k.endsWith(SUF)){ clearTimeout(espera); espera = setTimeout(sincronizar, 2000) }
};
addEventListener('online', () => setTimeout(() => sincronizar(true), 1500));
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') sincronizar(); else sincronizar(true) });
setTimeout(() => sincronizar(true), 1500);

window.AEP_MARCAS = { sincronizar, pendentes };
})();
