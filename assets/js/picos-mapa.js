/* AEP_MAPA(box): mapa real (OpenStreetMap / satélite) com um ponto em cada pico (Marcelo, 13/12/2026).
   Usado na página inicial (#mapa) e em picos/index.html. Precisa de data.js e site.js antes.
   - posição: mapa.lat / mapa.lon de cada área em data.js (pico sem mapa fica só na lista);
   - mouse: passar mostra o resumo, clicar abre o pico; toque: 1º toque mostra, 2º abre; teclado: foco mostra, Enter abre;
   - regiões (D.regioes) aproximam o mapa do grupo; pontos muito próximos (Cocalzinho) se afastam com uma linha até o local real.
   Leaflet 1.9.4 vem do cdnjs, carregado só quando o mapa aparece. */
(function(){
const LCSS='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
      LJS='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
let carregando=null;
const carrega=()=>window.L?Promise.resolve():carregando||(carregando=new Promise((ok,erro)=>{
  const l=document.createElement('link');l.rel='stylesheet';l.href=LCSS;document.head.appendChild(l);
  const s=document.createElement('script');s.src=LJS;s.onload=ok;s.onerror=erro;document.head.appendChild(s)}));

/* nome curto no ponto do mapa */
const CURTO={'pousoalto':'Pouso Alto','baleia':'Morro da Baleia','belquior':'Belchior','fercal':'Fercal',
  'pep-trespicos':'PEP Três Picos','macaco':'Macaco','pep-boulders':'PEP Boulders','vico':'Vico','cidadedepedra':'Cidade de Pedra'};
const COR=['#3f7f2a','#2c6e8f','#b8741a','#a4472f'];

window.AEP_MAPA=function(box){
  const D=AEP_DATA,A=AEP_AREAS,e=AEP_UTIL.esc,R=document.body.dataset.root||'./';
  const titulo=a=>a.parent?a.parent.sigla+' · '+a.nome:(a.rotulo||a.nome);
  const href=a=>R+'picos/acesso/'+a.id+'.html';
  const temMapa=a=>a&&a.mapa&&a.mapa.lat!=null&&a.mapa.lon!=null;
  const REG=(D.regioes||[]).map((r,i)=>({...r,cor:COR[i%COR.length]}));
  const regDe=id=>REG.find(r=>r.areas.includes(id))||{nome:'',cor:COR[0]};
  const ORD=REG.flatMap(r=>r.areas).map(id=>A.list.find(a=>a.id===id)).filter(temMapa);
  const curto=a=>CURTO[a.id]||a.rotulo||a.sigla||a.nome;
  const toque=matchMedia('(hover:none)').matches;

  box.classList.add('pm');
  box.innerHTML=`<div class="pm-map">
    <ul class="pm-reg" aria-label="Regiões"><li><button type="button" data-r="-1" aria-pressed="true" style="--rc:var(--ink)">Todos <small>${ORD.length}</small></button></li>${REG.map((r,i)=>`<li><button type="button" data-r="${i}" aria-pressed="false" style="--rc:${r.cor}">${e(r.nome)} <small>${r.areas.filter(id=>ORD.some(a=>a.id===id)).length}</small></button></li>`).join('')}</ul>
    <div class="pm-leaf" aria-label="Mapa dos picos"></div>
    <p class="pm-hint">${toque?'Toque num pico para ver o resumo; toque de novo para abrir. Use dois dedos para aproximar.':'Passe o mouse num pico para ver o resumo; clique para abrir. Use + e − para aproximar.'}</p></div>
    <aside class="pm-card intro" aria-live="polite"></aside>`;
  const leaf=box.querySelector('.pm-leaf'),cardEl=box.querySelector('.pm-card'),regEl=box.querySelector('.pm-reg');
  const mk={};let cur=null,map=null;

  const intro=()=>{cur=null;cardEl.className='pm-card intro';cardEl.style.removeProperty('--rc');
    Object.values(mk).forEach(o=>o.el.classList.remove('on'));
    cardEl.innerHTML=`<span class="tag">${ORD.length} picos · ${REG.length} regiões</span>
    <h3 style="margin-top:12px">Onde escalar no Planalto Central</h3>
    <p class="mute">Cada ponto do mapa é um pico, no lugar onde ele fica. ${toque?'Toque':'Passe o mouse'} num ponto para ver o resumo, ou escolha uma região para aproximar.</p>
    <div class="acts"><button class="btn" type="button" data-go="0">Começar por ${e(curto(ORD[0]))}</button></div>`};

  const show=(id,mover)=>{const i=ORD.findIndex(a=>a.id===id);if(i<0)return;const a=ORD[i],r=regDe(id),n=A.secsOf(a).length;cur=id;
    Object.entries(mk).forEach(([k,o])=>{o.el.classList.toggle('on',k===id);if(k===id)o.m.setZIndexOffset(1000);else o.m.setZIndexOffset(0)});
    if(mover&&map&&mk[id]&&!map.getBounds().pad(-.1).contains(mk[id].m.getLatLng()))map.panTo(mk[id].m.getLatLng());
    cardEl.className='pm-card';cardEl.style.setProperty('--rc',r.cor);
    cardEl.innerHTML=`<div class="ph" style="background-image:url('${R+a.foto}')"><span class="tag">${e(r.nome)}</span></div>
    <div class="bd"><h3>${e(titulo(a))}</h3>
    <p class="meta">${e(a.local||'')}${a.distancia?' · '+e(a.distancia):''}</p>
    <div class="facts">${a.estilo?`<span>${e(a.estilo)}</span>`:''}${n?`<span>${n===1?'1 croqui digital':n+' croquis digitais'}</span>`:''}${a.mapa.aprox?'<span class="aprox">local aproximado</span>':''}</div>
    <p data-resumo></p>
    <div class="acts"><a class="btn" href="${href(a)}">Abrir pico</a><a class="btn ghost" href="${href(a)}#croquis">Croquis${n?' ('+n+')':''}</a></div>
    <div class="nav2"><button type="button" data-go="${(i-1+ORD.length)%ORD.length}" aria-label="Pico anterior">‹ Anterior</button><span>${i+1} de ${ORD.length}</span><button type="button" data-go="${(i+1)%ORD.length}" aria-label="Próximo pico">Próximo ›</button></div></div>`;
    const rp=cardEl.querySelector('[data-resumo]');rp.textContent=AEP_UTIL.textoResumo(a,rp)};
  cardEl.addEventListener('click',ev=>{const b=ev.target.closest('[data-go]');if(b)show(ORD[+b.dataset.go].id,true)});
  intro();

  carrega().then(()=>{
    map=L.map(leaf,{scrollWheelZoom:false,dragging:!L.Browser.mobile,zoomSnap:.25,minZoom:5,maxZoom:17});
    const ruas=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
    const sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:18,attribution:'Imagens © Esri'});
    L.control.layers({'Mapa':ruas,'Satélite':sat},null,{position:'topright'}).addTo(map);
    map.attributionControl.setPrefix(false);
    /* o mapa precisa de uma vista antes de criar os pontos */
    const todos=L.latLngBounds(ORD.map(a=>[a.mapa.lat,a.mapa.lon]));
    const enquadra=b=>map.fitBounds(b,{padding:[60,60],maxZoom:11});
    enquadra(todos);

    let pt='mouse',pdT=0;
    leaf.addEventListener('pointerdown',ev=>{pt=ev.pointerType;pdT=Date.now()},true);
    ORD.forEach(a=>{const r=regDe(a.id);
      const icon=L.divIcon({className:'pmk',iconSize:[0,0],iconAnchor:[0,0],
        html:`<span class="pmk-leg"></span><span class="pmk-dot"></span><span class="pmk-pin"><img src="${R+a.foto}" alt=""><b>${e(curto(a))}</b></span>`});
      const m=L.marker([a.mapa.lat,a.mapa.lon],{icon,keyboard:true,riseOnHover:true}).addTo(map);
      const el=m.getElement();el.style.setProperty('--rc',r.cor);el.dataset.id=a.id;
      el.setAttribute('role','link');el.setAttribute('aria-label',titulo(a)+', '+r.nome);
      mk[a.id]={m,el,a};
      m.on('mouseover',()=>{if(pt==='mouse')show(a.id)});
      m.on('click',()=>{if(pt==='mouse'||cur===a.id){location.href=href(a);return}
        show(a.id);if(matchMedia('(max-width:900px)').matches)cardEl.scrollIntoView({behavior:'smooth',block:'nearest'})});
      el.addEventListener('focus',()=>{if(Date.now()-pdT>600)show(a.id)})});

    /* pontos a menos de MIN px se afastam; uma linha fina liga o ponto ao local real */
    const MIN=78;
    const espalha=()=>{const W=leaf.clientWidth,H=leaf.clientHeight;
      const P=ORD.map((a,i)=>({id:a.id,p:map.latLngToContainerPoint(mk[a.id].m.getLatLng()),x:0,y:0,i}));
      /* mantém a foto e o nome dentro do mapa */
      const prende=q=>{const cx=q.p.x+q.x,cy=q.p.y+q.y,lx=52,top=34,bot=52;
        if(q.p.x<-lx||q.p.x>W+lx||q.p.y<-top||q.p.y>H+bot)return;
        if(cx<lx)q.x+=lx-cx;if(cx>W-lx)q.x-=cx-(W-lx);if(cy<top)q.y+=top-cy;if(cy>H-bot)q.y-=cy-(H-bot)};
      for(let it=0;it<80;it++){let mexeu=false;
        for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const a=P[i],b=P[j];
          let dx=(b.p.x+b.x)-(a.p.x+a.x),dy=(b.p.y+b.y)-(a.p.y+a.y);if(!dx&&!dy){dx=j-i;dy=.5}
          const d=Math.hypot(dx,dy);if(d<MIN){const k=(MIN-d)/2/d;a.x-=dx*k;a.y-=dy*k;b.x+=dx*k;b.y+=dy*k;mexeu=true}}
        P.forEach(prende);
        if(!mexeu)break}
      P.forEach(q=>{const el=mk[q.id].el,len=Math.hypot(q.x,q.y);
        el.style.setProperty('--dx',q.x.toFixed(1)+'px');el.style.setProperty('--dy',q.y.toFixed(1)+'px');
        el.style.setProperty('--len',len.toFixed(1)+'px');el.style.setProperty('--ang',Math.atan2(q.y,q.x)+'rad');
        el.classList.toggle('desloc',len>6)})};
    map.on('zoomend viewreset moveend resize',espalha);

    espalha();
    new ResizeObserver(()=>map.invalidateSize()).observe(leaf);

    /* regiões: aproxima e destaca o grupo; "Todos" volta ao mapa inteiro */
    const destaca=i=>{const r=i<0?null:REG[i];leaf.classList.toggle('dim',!!r);
      Object.entries(mk).forEach(([k,o])=>o.el.classList.toggle('hl',!!r&&r.areas.includes(k)))};
    regEl.querySelectorAll('button').forEach(b=>{const i=+b.dataset.r;
      b.addEventListener('mouseenter',()=>{if(i>=0)destaca(i)});
      b.addEventListener('mouseleave',()=>destaca(+regEl.querySelector('[aria-pressed=true]').dataset.r));
      b.addEventListener('click',()=>{regEl.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));destaca(i);
        if(i<0){enquadra(todos);intro();return}
        const as=ORD.filter(a=>REG[i].areas.includes(a.id));if(!as.length)return;
        enquadra(L.latLngBounds(as.map(a=>[a.mapa.lat,a.mapa.lon])).pad(as.length>1?.15:0));show(as[0].id)})});
  }).catch(err=>{console.error('Mapa dos picos:',err);leaf.classList.add('off');leaf.innerHTML='<p>Não foi possível carregar o mapa (sem internet?). Os picos estão na lista abaixo.</p>'});
};
})();
