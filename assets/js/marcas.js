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
function pendentes(){ const u = usuario(); return u && u.aep ? diferenca(u).length : 0 }

let rodando = null;
async function sincronizar(){
  if(rodando) return rodando;
  return rodando = (async () => {
    try{
      const u = usuario(), url = API();
      if(!u || !u.aep || !url || !navigator.onLine) return {ok:false};
      if(sessionStorage.getItem('aep:marcas-recusado') === u.aep) return {ok:false};
      const itens = diferenca(u); if(!itens.length) return {ok:true, enviadas:0};
      let n = 0;
      for(let i = 0; i < itens.length; i += 400){
        const lote = itens.slice(i, i + 400);
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
        let j;
        try{
          const r = await fetch(url, {method:'POST', signal:ctl.signal, headers:{'Content-Type':'text/plain;charset=utf-8'},
            body:JSON.stringify({acao:'marcas', aep:u.aep, email:u.email, itens:lote.map(({lk, id, s, at}) => ({lk, id, s, at}))})});
          j = await r.json();
        } finally { clearTimeout(t) }
        if(!j || !j.ok){
          /* número não reconhecido (ex.: usuário de demonstração) ou script antigo: tenta de novo só na próxima sessão */
          sessionStorage.setItem('aep:marcas-recusado', u.aep);
          return {ok:false, erro:j && j.erro};
        }
        const env = ler(chaveEnv(u)) || {};
        lote.forEach(x => { const m = env[x.lk] = env[x.lk] || {}; if(x.v) m[x.id] = x.v; else delete m[x.id]; if(!Object.keys(m).length) delete env[x.lk] });
        localStorage.setItem(chaveEnv(u), JSON.stringify(env));
        n += lote.length;
      }
      document.dispatchEvent(new CustomEvent('aep:marcas', {detail:{enviadas:n}}));
      return {ok:true, enviadas:n};
    }catch(e){ return {ok:false, rede:true} }
    finally{ rodando = null }
  })();
}

/* o croqui digital salva com localStorage.setItem(...-sends-v1): 2 s depois de cada toque, sincroniza */
let espera;
const setItem = Storage.prototype.setItem;
Storage.prototype.setItem = function(k, v){
  setItem.call(this, k, v);
  if(this === localStorage && typeof k === 'string' && k.endsWith(SUF)){ clearTimeout(espera); espera = setTimeout(sincronizar, 2000) }
};
addEventListener('online', () => setTimeout(sincronizar, 1500));
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') sincronizar() });
setTimeout(sincronizar, 1500);

window.AEP_MARCAS = { sincronizar, pendentes };
})();
