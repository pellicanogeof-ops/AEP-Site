/* AEP_SETORES(box, opt): mapa dos setores de um pico, no mesmo estilo do mapa dos picos (Marcelo, 14/12/2026).
   Usado em PEP Boulders (picos/acesso/pep-boulders.html, parte "Croquis"). site.js carrega este arquivo e
   assets/css/picos.css quando os setores do pico têm mapa.lat/lon em data.js.
   opt = { secs:[setores], zonas:[{nome,sub,setores:[ids]}], acts:s=>html dos botões, root, guarita:{lat,lon,nome} }
   - cada setor é um ponto com a foto (thumb) do croqui; zonas = grupos de setores próximos (chips no topo);
   - mouse: passar mostra o resumo, clicar fixa o resumo; toque: 1º toque mostra; os botões do resumo abrem o croqui;
   - pontos no mesmo lugar (Cine/Mocó/Expedição, Ecovila/29 e Fya Burn) se afastam com uma linha até o local real.
   Leaflet 1.9.4 vem do cdnjs (o mesmo do mapa dos picos). */
(function(){
const LCSS='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
      LJS='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
let carregando=null;
const carrega=()=>window.L?Promise.resolve():carregando||(carregando=new Promise((ok,erro)=>{
  const l=document.createElement('link');l.rel='stylesheet';l.href=LCSS;document.head.appendChild(l);
  const s=document.createElement('script');s.src=LJS;s.onload=ok;s.onerror=erro;document.head.appendChild(s)}));

/* nome curto no ponto */
const CURTO={jurassico:'Jurássico',casacobra:'Casa da Cobra',cine:'Cine',ecovila:'Ecovila',expedicao:'Expedição',
  vizinhodacobra:'Vizinho da Cobra',salaodeguerra:'Salão de Guerra',valeencantado:'Vale Encantado',fyaburn:'29 e Fya Burn'};
const COR=['#3f7f2a','#2c6e8f','#b8741a','#a4472f','#6b4c9a','#1f8a7a','#8a5a1f','#3a5f8f'];

/* resumo de cada setor a partir do croqui.json: blocos, linhas e faixa de grau */
const resumos={};
const resumo=(R,s)=>resumos[s.id]||(resumos[s.id]=fetch(R+'croquis/'+s.id+'/croqui.json').then(r=>r.json()).then(j=>{
  const bl=(j.blocks||[]).concat((j.sectors||[]).flatMap(x=>x.blocks||[]));
  /* groups = linhas sem foto do setor: também contam */
  const ps=bl.concat(j.groups||[]).flatMap(b=>b.problems||[]);
  const g=ps.map(p=>/V(\d+)/i.exec(p.grade||'')).filter(Boolean).map(m=>+m[1]);
  /* setor ainda sem fotos (17/12/2026): os blocos são os grupos da planilha */
  return {blocos:bl.length||(j.groups||[]).length,linhas:ps.length,min:g.length?Math.min(...g):null,max:g.length?Math.max(...g):null}}).catch(()=>null));

window.AEP_SETORES=function(box,opt){
  const e=AEP_UTIL.esc,R=opt.root||'./';
  const temMapa=s=>s&&s.mapa&&s.mapa.lat!=null&&s.mapa.lon!=null;
  const ZON=(opt.zonas||[]).map((z,i)=>({...z,cor:COR[i%COR.length]}));
  const zonaDe=id=>ZON.find(z=>z.setores.includes(id))||{nome:'',cor:COR[0]};
  /* ordem: a das zonas (de leste para oeste, saindo da Guarita Leste); setores fora das zonas no fim */
  const ids=[...ZON.flatMap(z=>z.setores),...opt.secs.map(s=>s.id)];
  const ORD=[...new Set(ids)].map(id=>opt.secs.find(s=>s.id===id)).filter(temMapa);
  const curto=s=>CURTO[s.id]||s.nome.replace(/^Setor /,'');
  const toque=matchMedia('(hover:none)').matches;

  box.classList.add('pm','pm-set');
  box.innerHTML=`<div class="pm-map">
    ${ZON.length?`<ul class="pm-reg" aria-label="Zonas"><li><button type="button" data-r="-1" aria-pressed="true" style="--rc:var(--ink)">Todos <small>${ORD.length}</small></button></li>${ZON.map((z,i)=>`<li><button type="button" data-r="${i}" aria-pressed="false" style="--rc:${z.cor}" title="${e(z.setores.map(id=>curto(opt.secs.find(s=>s.id===id)||{id,nome:id})).join(', '))}">${e(z.nome)} <small>${z.setores.filter(id=>ORD.some(s=>s.id===id)).length}</small></button></li>`).join('')}</ul>`:''}
    <div class="pm-leaf" aria-label="Mapa dos setores"></div>
    <p class="pm-hint">${toque?'Toque num setor para ver o resumo e abrir o croqui. Use dois dedos para aproximar.':'Passe o mouse num setor para ver o resumo; clique para fixar. Use + e − para aproximar.'}</p></div>
    <aside class="pm-card intro" aria-live="polite"></aside>`;
  const leaf=box.querySelector('.pm-leaf'),cardEl=box.querySelector('.pm-card'),regEl=box.querySelector('.pm-reg');
  const mk={};let cur=null,map=null;

  const intro=()=>{cur=null;cardEl.className='pm-card intro';cardEl.style.removeProperty('--rc');
    Object.values(mk).forEach(o=>o.el.classList.remove('on'));
    cardEl.innerHTML=`<span class="tag">${ORD.length} setores${ZON.length?' · '+ZON.length+' zonas':''}</span>
    <h3 style="margin-top:12px">Setores de boulder</h3>
    <p class="mute">Cada ponto é um setor, no estacionamento de onde se chega a ele. ${toque?'Toque':'Passe o mouse'} num ponto para ver o resumo e abrir o croqui, ou escolha uma zona para aproximar.</p>
    ${opt.guarita?`<p class="small mute">O ponto <b class="pm-p">P</b> é a ${e(opt.guarita.nome||'entrada')}.</p>`:''}
    ${opt.fora?`<p class="small mute"><a href="#fora-mapa">${opt.fora===1?'1 setor':opt.fora+' setores'} fora do mapa</a> (${e(opt.foraPor||'local secreto')}).</p>`:''}
    <div class="acts"><button class="btn" type="button" data-go="0">Começar por ${e(curto(ORD[0]))}</button></div>`};

  const show=(id,mover)=>{const i=ORD.findIndex(s=>s.id===id);if(i<0)return;const s=ORD[i],z=zonaDe(id);cur=id;
    Object.entries(mk).forEach(([k,o])=>{o.el.classList.toggle('on',k===id);o.m.setZIndexOffset(k===id?1000:0)});
    if(mover&&map&&mk[id]&&!map.getBounds().pad(-.1).contains(mk[id].m.getLatLng()))map.panTo(mk[id].m.getLatLng());
    const ll=s.mapa.lat.toFixed(6)+', '+s.mapa.lon.toFixed(6);
    cardEl.className='pm-card';cardEl.style.setProperty('--rc',z.cor);
    cardEl.innerHTML=`<div class="ph" style="background-image:url('${R}croquis/${s.id}/${s.thumb}')">${z.nome?`<span class="tag">${e(z.nome)}</span>`:''}</div>
    <div class="bd"><h3>${e(s.nome)}</h3>
    <p class="meta"><a href="https://www.google.com/maps/dir/?api=1&destination=${s.mapa.lat},${s.mapa.lon}" target="_blank" rel="noopener" title="Rota até o estacionamento no Google Maps">🅿 Estacionamento: ${ll}</a></p>
    <div class="facts" data-res><span class="ld">…</span>${s.mapa.aprox?'<span class="aprox">local aproximado</span>':''}</div>
    ${s.mapa.nota?`<p class="small mute">${e(s.mapa.nota)}</p>`:''}
    <div class="acts">${opt.acts(s)}</div>
    <div class="nav2"><button type="button" data-go="${(i-1+ORD.length)%ORD.length}" aria-label="Setor anterior">‹ Anterior</button><span>${i+1} de ${ORD.length}</span><button type="button" data-go="${(i+1)%ORD.length}" aria-label="Próximo setor">Próximo ›</button></div></div>`;
    if(window.AEP_OFF)AEP_OFF.montar(cardEl);
    resumo(R,s).then(r=>{if(cur!==id)return;const f=cardEl.querySelector('[data-res]');if(!f)return;
      f.querySelector('.ld')?.remove();if(!r)return;
      f.insertAdjacentHTML('afterbegin',`<span>${r.blocos} ${r.blocos===1?'bloco':'blocos'}</span><span>${r.linhas} ${r.linhas===1?'linha':'linhas'}</span>${r.min!=null?`<span>V${r.min}${r.max>r.min?' a V'+r.max:''}</span>`:''}`)})};
  cardEl.addEventListener('click',ev=>{const b=ev.target.closest('[data-go]');if(b)show(ORD[+b.dataset.go].id,true)});
  intro();

  carrega().then(()=>{
    map=L.map(leaf,{scrollWheelZoom:false,dragging:!L.Browser.mobile,zoomSnap:.25,minZoom:10,maxZoom:18});
    const ruas=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
    const sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:18,attribution:'Imagens © Esri'});
    /* setores ficam no mato: começa no satélite, que mostra as pedras e as trilhas */
    sat.addTo(map);
    L.control.layers({'Satélite':sat,'Mapa':ruas},null,{position:'topright'}).addTo(map);
    map.attributionControl.setPrefix(false);
    const todos=L.latLngBounds(ORD.map(s=>[s.mapa.lat,s.mapa.lon]));
    if(opt.guarita)todos.extend([opt.guarita.lat,opt.guarita.lon]);
    const enquadra=b=>map.fitBounds(b,{padding:[36,36],maxZoom:17});
    enquadra(todos);

    /* entrada do parque (não abre nada) */
    if(opt.guarita)L.marker([opt.guarita.lat,opt.guarita.lon],{interactive:false,keyboard:false,
      icon:L.divIcon({className:'pm-gua',iconSize:[0,0],html:`<span class="pm-p" title="${e(opt.guarita.nome||'')}">P</span><b>Guarita</b>`})}).addTo(map);

    let pt='mouse',pdT=0;
    leaf.addEventListener('pointerdown',ev=>{pt=ev.pointerType;pdT=Date.now()},true);
    ORD.forEach(s=>{const z=zonaDe(s.id);
      const icon=L.divIcon({className:'pmk',iconSize:[0,0],iconAnchor:[0,0],
        html:`<span class="pmk-leg"></span><span class="pmk-dot"></span><span class="pmk-pin"><img src="${R}croquis/${s.id}/${s.thumb}" alt=""><b>${e(curto(s))}</b></span>`});
      const m=L.marker([s.mapa.lat,s.mapa.lon],{icon,keyboard:true,riseOnHover:true}).addTo(map);
      const el=m.getElement();el.style.setProperty('--rc',z.cor);el.dataset.id=s.id;
      el.setAttribute('role','button');el.setAttribute('aria-label',s.nome+(z.nome?', '+z.nome:''));
      mk[s.id]={m,el,s};
      m.on('mouseover',()=>{if(pt==='mouse')show(s.id)});
      m.on('click',()=>{show(s.id);if(matchMedia('(max-width:900px)').matches)cardEl.scrollIntoView({behavior:'smooth',block:'nearest'})});
      el.addEventListener('keydown',ev=>{if(ev.key==='Enter'){const a=cardEl.querySelector('.acts a.btn');if(a)a.click()}});
      el.addEventListener('focus',()=>{if(Date.now()-pdT>600)show(s.id)})});

    /* pontos a menos de MIN px se afastam; uma linha fina liga o ponto ao local real */
    /* mapa estreito (celular): pontos pequenos para não embaralhar */
    const MIN=leaf.clientWidth<600?42:52,SX=leaf.clientWidth<600?2:1.7;leaf.classList.toggle('compacto',leaf.clientWidth<600);
    const espalha=()=>{const W=leaf.clientWidth,H=leaf.clientHeight;
      const P=ORD.map((s,i)=>({id:s.id,p:map.latLngToContainerPoint(mk[s.id].m.getLatLng()),x:0,y:0,i}));
      const prende=q=>{const cx=q.p.x+q.x,cy=q.p.y+q.y,lx=56,top=34,bot=52;
        if(q.p.x<-lx||q.p.x>W+lx||q.p.y<-top||q.p.y>H+bot)return;
        if(cx<lx)q.x+=lx-cx;if(cx>W-lx)q.x-=cx-(W-lx);if(cy<top)q.y+=top-cy;if(cy>H-bot)q.y-=cy-(H-bot)};
      for(let it=0;it<120;it++){let mexeu=false;
        for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const a=P[i],b=P[j];
          let dx=(b.p.x+b.x)-(a.p.x+a.x),dy=(b.p.y+b.y)-(a.p.y+a.y);
          /* mesmo ponto exato: abre em leque */
          if(Math.abs(dx)<.01&&Math.abs(dy)<.01){const t=(j-i)*2.1;dx=Math.cos(t);dy=Math.sin(t)}
          /* nomes são largos: conta a distância na horizontal como menor */
          const d=Math.hypot(dx/SX,dy/1.3);if(d<MIN){const k=(MIN-d)/2/d;a.x-=dx*k;a.y-=dy*k;b.x+=dx*k;b.y+=dy*k;mexeu=true}}
        P.forEach(prende);
        if(!mexeu)break}
      P.forEach(q=>{const el=mk[q.id].el,len=Math.hypot(q.x,q.y);
        el.style.setProperty('--dx',q.x.toFixed(1)+'px');el.style.setProperty('--dy',q.y.toFixed(1)+'px');
        el.style.setProperty('--len',len.toFixed(1)+'px');el.style.setProperty('--ang',Math.atan2(q.y,q.x)+'rad');
        el.classList.toggle('desloc',len>6)})};
    map.on('zoomend viewreset moveend resize',espalha);
    espalha();
    new ResizeObserver(()=>map.invalidateSize()).observe(leaf);

    const destaca=i=>{const z=i<0?null:ZON[i];leaf.classList.toggle('dim',!!z);
      Object.entries(mk).forEach(([k,o])=>o.el.classList.toggle('hl',!!z&&z.setores.includes(k)))};
    if(regEl)regEl.querySelectorAll('button').forEach(b=>{const i=+b.dataset.r;
      b.addEventListener('mouseenter',()=>{if(i>=0)destaca(i)});
      b.addEventListener('mouseleave',()=>destaca(+regEl.querySelector('[aria-pressed=true]').dataset.r));
      b.addEventListener('click',()=>{regEl.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));destaca(i);
        if(i<0){enquadra(todos);intro();return}
        const ss=ORD.filter(s=>ZON[i].setores.includes(s.id));if(!ss.length)return;
        /* zona com um ponto só (ou pontos iguais): aproxima sem exagerar */
        map.fitBounds(L.latLngBounds(ss.map(s=>[s.mapa.lat,s.mapa.lon])).pad(.4),{padding:[90,90],maxZoom:16.5});show(ss[0].id)})});
  }).catch(err=>{console.error('Mapa dos setores:',err);leaf.classList.add('off');leaf.innerHTML='<p>Não foi possível carregar o mapa (sem internet?). Use Anterior / Próximo no quadro ao lado para ver os setores.</p>';
    show(ORD[0].id)});
};
})();
