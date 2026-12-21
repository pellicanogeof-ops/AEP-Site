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
    saci:['pep-boulders','pep-cocalcinhas-2023.pdf'], cine:['pep-boulders','pep-cocalcinhas-2023.pdf'], ecovila:['pep-boulders','pep-cocalcinhas-2023.pdf'],
    enforcados:['pep-boulders','pep-rock-rodeio-2026.pdf'], vizinhodacobra:['pep-boulders','pep-rock-rodeio-2026.pdf'], salaodeguerra:['pep-boulders','pep-rock-rodeio-2026.pdf'],
    expedicao:['pep-boulders','pep-rock-rodeio-2026.pdf'], moco:['pep-boulders','pep-rock-rodeio-2026.pdf'], valeencantado:['pep-boulders','pep-rock-rodeio-2026.pdf'],
    gol:['pep-boulders','pep-rock-rodeio-2026.pdf'], fyaburn:['pep-boulders','pep-rock-rodeio-2026.pdf'], pista:['pep-boulders','pep-rock-rodeio-2026.pdf'], bosque:['pep-boulders','pep-rock-rodeio-2026.pdf'],
    /* setores novos de 17/12/2026: sem PDF original */
    altatensao:['pep-boulders',''], caminhodoleite:['pep-boulders',''], bocadefumo:['pep-boulders',''], aerolitos:['pep-boulders',''], mesa:['pep-boulders',''],
    carrapatos:['pep-boulders',''], cidadecenografica:['pep-boulders',''], valedasmutucas:['pep-boulders',''], valedolobo:['pep-boulders',''], atlantida:['pep-boulders',''],
    trespicos:['pep-trespicos','pep-tres-picos-mini-guia.pdf'], macaco:['macaco','macaco.pdf'],
    belquior:['belquior','belchior-guia.pdf'], fercal:['fercal','fercal-guia.pdf'],
    vico:['vico','vico-guia.pdf'], baleia:['baleia','baleia-guia.pdf'], pousoalto:['pousoalto','pouso-alto-guia.pdf'],
    cidadedepedra:['cidadedepedra','cidade-de-pedra.pdf']
  }[setor] || ['pep-boulders',''];
  var picoPage = ROOT+'picos/acesso/'+INFO[0]+'.html#croquis';
  var u = null;
  try{ var e = localStorage.getItem('aep:session'); if(e){ u = (JSON.parse(localStorage.getItem('aep:users')||'{}'))[e] || null } }catch(x){}
  var next = encodeURIComponent('croquis/'+setor+'/live.html');
  if(!u){ location.replace(ROOT+'conta/login.html?next='+next); return }
  if(!u.aep){ location.replace(picoPage); return }
  /* croquis offline travam quando a anuidade vence (data guardada no último login com internet; plano sem data: 35 dias
     depois da última conferência). Marca a sessão como vencida e manda conferir de novo quando houver internet. */
  var hj = new Date(), hoje = hj.getFullYear()+'-'+('0'+(hj.getMonth()+1)).slice(-2)+'-'+('0'+hj.getDate()).slice(-2);
  var vencido = /^\d{4}-\d{2}-\d{2}$/.test(u.venc||'') ? u.venc < hoje : (u.checado ? (new Date(hoje) - new Date(u.checado))/864e5 > 35 : false);
  if(vencido){
    try{ var us = JSON.parse(localStorage.getItem('aep:users')||'{}'); us[u.email].aep=''; us[u.email].status='vencido'; localStorage.setItem('aep:users', JSON.stringify(us)); sessionStorage.removeItem('aep:refresh') }catch(x){}
    location.replace(navigator.onLine ? picoPage : ROOT+'conta/offline.html'); return;
  }
  window.AEP_LK_PREFIX = 'aep:'+u.email+':';
  var css = document.createElement('style');
  css.textContent = '.aep-bar{position:sticky;top:0;z-index:60;display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;background:#22481a;color:#fff;padding:6px max(4vw,14px);font:600 15px "Source Sans 3",system-ui,sans-serif}'+
    '.aep-bar a{color:#fff;text-decoration:none;display:inline-flex;align-items:center;gap:8px;min-height:40px}.aep-bar a:hover{text-decoration:underline}'+
    '.aep-bar img{width:30px;height:30px;background:#fff;border-radius:7px;padding:2px}.aep-bar .sp{margin-left:auto;opacity:.9;font-weight:400;font-size:14px}'+
    '.aep-bar .mode{font:700 12px Archivo,sans-serif;background:rgba(255,255,255,.16);border-radius:6px;padding:2px 8px}'+
    '@media print{.aep-bar{display:none}} .tools{top:52px!important} @media(max-width:600px){.aep-bar .sp{display:none}}'+
    /* fotos desenhadas em canvas e sem o menu de "salvar imagem" do toque longo (desestimula copiar; sem marca-d'água) */
    '.aep-cv{position:absolute;pointer-events:none;display:block}.aep-cvsvg{position:relative;z-index:1}#dlgi{position:relative}'+
    '.mapbox,#dlgi,.ov figure,.extra figure{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}'+
    '.ov figure canvas{display:block;width:100%;height:auto;max-height:calc(100vh - var(--top) - 80px);object-fit:contain;background:#fff}.ovx canvas{max-height:none!important}'+
    '.extra canvas{display:block;width:100%;height:auto}#dlgi canvas.aep-img{max-width:96vw;max-height:88vh;width:auto;height:auto;display:block;margin:auto;background:#fff}';
  document.head.appendChild(css);
  /* o croqui digital não pode virar PDF (Marcelo, 21/12/2026): imprimir / "salvar como PDF" sai em branco, só com um aviso.
     Os PDFs para baixar são só os croquis originais (croquis/pdf/). */
  var semPdf = document.createElement('style');
  semPdf.textContent = '@media print{html,body{background:#fff!important}body>*{display:none!important}'+
    'body::before{content:"O croqui digital da AEP não pode ser impresso nem salvo em PDF. Baixe o croqui original em PDF na página de croquis do pico.";'+
    'display:block!important;font:16px/1.5 Arial,sans-serif;color:#000;padding:40px}}';
  (document.body || document.head).appendChild(semPdf);
  addEventListener('keydown', function(ev){ if((ev.ctrlKey||ev.metaKey) && (ev.key==='p'||ev.key==='P')){ ev.preventDefault(); ev.stopPropagation(); } }, true);
  var pdf = INFO[1] ? '<a href="'+ROOT+'croquis/pdf/'+encodeURIComponent(INFO[1])+'" download>⬇ Baixar PDF original</a>' : '';
  var bar = document.createElement('div'); bar.className='aep-bar';
  bar.innerHTML = '<a href="'+ROOT+'index.html"><img src="'+ROOT+'assets/img/logo.png" alt="">AEP</a>'+
    '<a href="'+picoPage+'">← Croquis</a>'+
    '<a href="'+ROOT+'conta/offline.html" data-offline-link'+(navigator.onLine?' hidden':'')+'>Offline</a>'+
    pdf+
    '<span data-off="'+setor+'"></span>'+
    '<span class="sp">Marcações salvas para '+(u.nome||u.email).replace(/[<>&]/g,'')+'</span>';
  document.body.prepend(bar);
  /* app instalável, "Baixar offline" e fila de contribuições */
  var off = document.createElement('script'); off.src = ROOT+'assets/js/offline.js'; document.head.appendChild(off);

  /* ---- fotos em canvas ----
     A foto do croqui fica num <canvas> por baixo do desenho (SVG) com as linhas; a <image> sai do SVG.
     As imagens soltas (mapa geral, fotos extras, ampliação) também viram canvas. */
  function vb(svg){ var v=(svg.getAttribute('viewBox')||'').split(/[\s,]+/).map(Number); return v.length===4&&v[2]>0 ? v : null }
  function svgCanvas(svg){
    var im = svg.querySelector(':scope > image');
    if(im){ svg.setAttribute('data-cvimg', JSON.stringify([im.getAttribute('href')||im.getAttribute('xlink:href'), +im.getAttribute('x')||0, +im.getAttribute('y')||0, +im.getAttribute('width'), +im.getAttribute('height')])); im.remove() }
    var d = svg.getAttribute('data-cvimg'); if(!d || svg._cv) return;
    d = JSON.parse(d); var par = svg.parentNode; if(!par) return;
    var cv = document.createElement('canvas'); cv.className='aep-cv'; cv.setAttribute('aria-hidden','true'); par.insertBefore(cv, svg);
    svg.classList.add('aep-cvsvg'); svg._cv = cv;
    var img = new Image(); img.decoding='async';
    var draw = function(){
      if(!img.naturalWidth || !cv.isConnected) return;
      var v = vb(svg); if(!v) return;
      var sr = svg.getBoundingClientRect(), pr = par.getBoundingClientRect(); if(!sr.width) return;
      cv.style.left = (sr.left-pr.left-par.clientLeft+par.scrollLeft)+'px'; cv.style.top = (sr.top-pr.top-par.clientTop+par.scrollTop)+'px';
      cv.style.width = sr.width+'px'; cv.style.height = sr.height+'px';
      var dpr = Math.min(3, Math.max(1, window.devicePixelRatio||1)), W = Math.round(sr.width*dpr), H = Math.round(sr.height*dpr);
      if(W*H > 16e6){ var q = Math.sqrt(16e6/(W*H)); W=Math.round(W*q); H=Math.round(H*q) }
      cv.width = W; cv.height = H;
      var g = cv.getContext('2d'), s = Math.min(W/v[2], H/v[3]), ox = (W-v[2]*s)/2, oy = (H-v[3]*s)/2;
      g.save(); g.beginPath(); g.rect(ox, oy, v[2]*s, v[3]*s); g.clip();
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, ox+(d[1]-v[0])*s, oy+(d[2]-v[1])*s, d[3]*s, d[4]*s); g.restore();
    };
    img.onload = draw; img.src = d[0];
    if(window.ResizeObserver) new ResizeObserver(draw).observe(svg); else addEventListener('resize', draw);
  }
  function imgCanvas(im){
    if(im._cv || im.closest('.aep-bar') || im.closest('.ct-dlg') || im.closest('.ct-card')) return; im._cv = 1;
    var go = function(){ if(!im.naturalWidth || !im.isConnected) return;
      var cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
      cv.className = (im.className ? im.className+' ' : '')+'aep-img'; cv.setAttribute('role','img'); if(im.alt) cv.setAttribute('aria-label', im.alt);
      cv.getContext('2d').drawImage(im, 0, 0); im.replaceWith(cv) };
    if(im.complete && im.naturalWidth) go(); else im.addEventListener('load', go, {once:true});
  }
  function varre(root){
    if(!root.querySelectorAll) return;
    root.querySelectorAll('#view svg, #dlgi svg').forEach(function(s){ if(s.querySelector(':scope > image') || s.hasAttribute('data-cvimg')) svgCanvas(s) });
    root.querySelectorAll('#view img, #dlgi img').forEach(imgCanvas);
  }
  new MutationObserver(function(ms){ ms.forEach(function(m){ m.addedNodes.forEach(function(n){ if(n.nodeType===1) varre(n.parentNode||n) }) }) })
    .observe(document.documentElement, {childList:true, subtree:true});
  ['contextmenu','dragstart'].forEach(function(ev){ document.addEventListener(ev, function(e){ if(e.target.closest && e.target.closest('.mapbox,#dlgi,.ov figure,.extra figure')) e.preventDefault() }) });
})();
