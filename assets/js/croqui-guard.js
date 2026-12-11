/* Carregado no topo de cada croqui digital (croquis/<setor>/live.html).
   - Exige login (pré-visualização): o croqui digital é só para associados AEP.
     Quem entrou só com e-mail volta para a página de croquis do pico, onde baixa o PDF original.
   - Faz o croqui digital salvar as marcações separadas por usuário (window.AEP_LK_PREFIX).
   - Mostra uma barra fina com o logo para voltar ao site e o link do PDF original (versão estática).
   Observação: é uma proteção só de navegador. Para restringir de verdade é preciso um servidor. */
(function(){
  var me = document.currentScript, mode = me.dataset.mode || 'live', setor = me.dataset.setor;
  var ROOT = '../../';
  /* pico e PDF original de cada setor (o mesmo que está em assets/js/data.js) */
  var INFO = {
    jurassico:['pep-boulders','pep-jurassic-v2.pdf'], casacobra:['pep-boulders','pep-cocalcinhas-2023.pdf'],
    saci:['pep-boulders','pep-cocalcinhas-2023.pdf'], cine:['pep-boulders','pep-cocalcinhas-2023.pdf'],
    trespicos:['pep-trespicos','pep-tres-picos-mini-guia.pdf'], macaco:['macaco','macaco.pdf'],
    belquior:['belquior','belchior-guia.pdf'], fercal:['fercal','fercal-guia.pdf'],
    vico:['vico','vico-guia.pdf'], baleia:['baleia','baleia-guia.pdf'], pousoalto:['pousoalto','pouso-alto-guia.pdf']
  }[setor] || ['pep-boulders',''];
  var picoPage = ROOT+'picos/acesso/'+INFO[0]+'.html#croquis';
  var u = null;
  try{ var e = localStorage.getItem('aep:session'); if(e){ u = (JSON.parse(localStorage.getItem('aep:users')||'{}'))[e] || null } }catch(x){}
  var next = encodeURIComponent('croquis/'+setor+'/live.html');
  if(!u){ location.replace(ROOT+'conta/login.html?next='+next); return }
  if(!u.aep){ location.replace(picoPage); return }
  window.AEP_LK_PREFIX = 'aep:'+u.email+':';
  var css = document.createElement('style');
  css.textContent = '.aep-bar{position:sticky;top:0;z-index:60;display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;background:#22481a;color:#fff;padding:6px max(4vw,14px);font:600 15px "Source Sans 3",system-ui,sans-serif}'+
    '.aep-bar a{color:#fff;text-decoration:none;display:inline-flex;align-items:center;gap:8px;min-height:40px}.aep-bar a:hover{text-decoration:underline}'+
    '.aep-bar img{width:30px;height:30px;background:#fff;border-radius:7px;padding:2px}.aep-bar .sp{margin-left:auto;opacity:.9;font-weight:400;font-size:14px}'+
    '.aep-bar .mode{font:700 12px Archivo,sans-serif;background:rgba(255,255,255,.16);border-radius:6px;padding:2px 8px}'+
    '@media print{.aep-bar{display:none}} .tools{top:52px!important} @media(max-width:600px){.aep-bar .sp{display:none}}';
  document.head.appendChild(css);
  var pdf = INFO[1] ? '<a href="'+ROOT+'croquis/pdf/'+encodeURIComponent(INFO[1])+'" download>⬇ Baixar PDF original</a>' : '';
  var bar = document.createElement('div'); bar.className='aep-bar';
  bar.innerHTML = '<a href="'+ROOT+'index.html"><img src="'+ROOT+'assets/img/logo.png" alt="">AEP</a>'+
    '<a href="'+picoPage+'">← Croquis</a>'+
    pdf+
    '<span class="sp">Marcações salvas para '+(u.nome||u.email).replace(/[<>&]/g,'')+(u.aep?' · AEP nº '+String(u.aep).replace(/[<>&]/g,''):'')+'</span>';
  document.body.prepend(bar);
})();
