/* AEP – exportar as cadenas e pegões do associado (Perfil › Exportar).
   Tudo roda no navegador: lê as marcações salvas pelos croquis digitais (localStorage)
   e gera um CSV (UTF-8 com BOM, separador ";" para o Excel em português) ou um PDF (jsPDF). */
(function(){
'use strict';
const D = window.AEP_DATA, U = window.AEP_UTIL, S = window.AEP_SENDS;
const ROOT = document.body.dataset.root || './';
const JSPDF = ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
               'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'];

/* nome do pico como aparece no menu (PEP dividido em Boulders e Três Picos) */
function picoNome(sec){
  if(sec.pico === 'pep') return sec.sport ? 'PEP Três Picos' : 'PEP Boulders';
  const p = (D.picos || []).find(x => x.id === sec.pico) || {};
  return p.rotulo || p.nome || sec.nome;
}
const dataBR = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : '' };

/* ordem pedida pelo Marcelo (13/12): primeiro Vias, por pico; depois Boulders, por setor.
   Croquis que não estão nas listas entram no fim do seu grupo, na ordem de data.js. */
const ORDEM_VIAS = ['macaco', 'trespicos', 'cidadedepedra', 'vico', 'belquior', 'fercal', 'baleia'];
const ORDEM_BOULDERS = ['casacobra', 'saci', 'ecovila', 'jurassico', 'cine',
  'enforcados', 'vizinhodacobra', 'salaodeguerra', 'expedicao', 'moco', 'valeencantado', 'gol', 'fyaburn', 'pista', 'bosque',
  'altatensao', 'caminhodoleite', 'bocadefumo', 'aerolitos', 'mesa', 'carrapatos', 'cidadecenografica', 'valedasmutucas', 'valedolobo', 'atlantida'];
function posicao(sec){
  const L = sec.sport ? ORDEM_VIAS : ORDEM_BOULDERS, i = L.indexOf(sec.id);
  return (sec.sport ? 0 : 1000) + (i >= 0 ? i : 100 + D.sectors.indexOf(sec));
}

/* uma linha por ascensão marcada: modalidade, pico, setor, bloco, nº, boulder/via, grau, tipo, data.
   Vias: grupo = pico, subgrupo = setor do croqui. Boulders: grupo = setor (Casa de Cobra, Saci…), subgrupo = bloco. */
async function linhas(u){
  const out = [];
  for(const sec of D.sectors){
    const marc = S.forUser(u, sec); if(!Object.keys(marc).length) continue;
    let cq; try{ cq = await S.croqui(sec) }catch(e){ continue }
    const j = cq.data, onde = {}; let k = 0;
    (j.blocks || []).concat(j.groups || []).forEach(b => (b.problems || []).forEach(p => onde[p.id] = {setor:sec.nome, bloco:b.name || '', ord:k++}));
    (j.sectors || []).forEach(s => (s.blocks || []).forEach(b => (b.problems || []).forEach(p =>
      onde[p.id] = {setor:s.name || sec.nome, bloco:b.name && !String(s.name || '').includes(b.name) ? b.name : '', ord:k++})));
    for(const [id, v] of Object.entries(marc)){
      if(v.s !== 'cadena' && v.s !== 'pegao') continue;
      const p = cq.byId[id]; if(!p) continue;
      const w = onde[id] || {setor:sec.nome, bloco:'', ord:1e6}, grau = String(p.gl || p.grade || '');
      const B = U.band(grau), via = !!sec.sport;
      out.push({ nome:p.name || 'Sem nome', n:p.n ?? '', bloco:w.bloco, setor:w.setor, pico:picoNome(sec),
                 grau, faixa:B ? B.k : -1, tipo:v.s === 'cadena' ? 'Cadena' : 'Pegão', iso:v.at || '', data:dataBR(v.at),
                 modal:via ? 'Via' : 'Boulder', pos:posicao(sec), ord:w.ord,
                 grupo:via ? picoNome(sec) : sec.nome, sub:via ? w.setor : w.bloco });
    }
  }
  /* modalidade → pico/setor na ordem pedida → ordem do croqui */
  return out.sort((a, b) => a.pos - b.pos || a.ord - b.ord);
}

function baixar(blob, nome){
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const arq = (u, ext) => 'AEP-ascensoes-' + String(u.nome || u.email).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') +
  '-' + new Date().toISOString().slice(0, 10) + '.' + ext;

/* ---------- CSV ---------- */
function csv(u, L){
  const q = s => { s = String(s ?? ''); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s };
  const cab = ['Modalidade', 'Pico', 'Setor', 'Bloco', 'Nº', 'Boulder/Via', 'Grau', 'Tipo', 'Data'];
  const rows = L.map(r => [r.modal, r.pico, r.setor, r.bloco, r.n, r.nome, r.grau, r.tipo, r.data]);
  const txt = '﻿' + [cab].concat(rows).map(r => r.map(q).join(';')).join('\r\n') + '\r\n';
  baixar(new Blob([txt], {type:'text/csv;charset=utf-8'}), arq(u, 'csv'));
}

/* ---------- PDF ---------- */
function script(src){ return new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s) }) }
async function jsPDF(){
  if(!(window.jspdf && window.jspdf.jsPDF)) await script(JSPDF[0]);
  const J = window.jspdf.jsPDF;
  if(!J.API.autoTable) await script(JSPDF[1]);
  return J;
}
/* logo como dataURL (null se não der: o PDF sai sem logo) */
function logo(){ return new Promise(ok => { const i = new Image(); i.onload = () => { try{
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0);
    ok({src:c.toDataURL('image/png'), w:i.naturalWidth, h:i.naturalHeight}) }catch(e){ ok(null) } };
  i.onerror = () => ok(null); i.src = ROOT + 'assets/img/logo.png' }) }
const rgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16)) };

async function pdf(u, L){
  const [J, lg] = await Promise.all([jsPDF(), logo()]);
  const doc = new J({unit:'mm', format:'a4'}), W = doc.internal.pageSize.getWidth(), M = 14;
  const VERDE = [31, 77, 58], CAD = [47, 158, 79], PEG = [242, 197, 24];
  /* cabeçalho: logo + nome do associado */
  let x = M;
  if(lg){ const h = 18, w = h * lg.w / lg.h; doc.addImage(lg.src, 'PNG', M, 12, w, h); x = M + w + 5 }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...VERDE);
  doc.text('Associação de Escalada do Planalto Central', x, 18);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(40);
  doc.text('Cadenas e pegões de ' + (u.nome || u.email), x, 25);
  doc.setFontSize(9); doc.setTextColor(110);
  doc.text('Gerado em ' + new Date().toLocaleDateString('pt-BR') + ' a partir das marcações no croqui digital', x, 30);
  doc.setDrawColor(...VERDE); doc.setLineWidth(.6); doc.line(M, 35, W - M, 35);

  const cad = L.filter(r => r.tipo === 'Cadena').length, peg = L.length - cad;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(20);
  doc.text(`${L.length} ascens${L.length === 1 ? 'ão' : 'ões'}: ${cad} cadena${cad === 1 ? '' : 's'} e ${peg} ${peg === 1 ? 'pegão' : 'pegões'}`, M, 44);

  /* resumo por faixa de grau (cores da AEP) */
  const fx = D.grades.map(g => ({g, c:0, p:0})), sem = {c:0, p:0};
  L.forEach(r => { const o = r.faixa >= 0 ? fx[r.faixa] : sem; r.tipo === 'Cadena' ? o.c++ : o.p++ });
  const corpoG = fx.map(o => [o.g.l, o.c, o.p, o.c + o.p]); if(sem.c + sem.p) corpoG.push(['Projeto / sem grau', sem.c, sem.p, sem.c + sem.p]);
  doc.autoTable({ startY:49, margin:{left:M, right:W / 2 + 2}, head:[['Faixa de grau', 'Cadenas', 'Pegões', 'Total']], body:corpoG,
    theme:'grid', styles:{fontSize:9, cellPadding:1.8}, headStyles:{fillColor:VERDE},
    columnStyles:{1:{halign:'center'}, 2:{halign:'center'}, 3:{halign:'center', fontStyle:'bold'}},
    didParseCell:d => { if(d.section === 'body' && d.column.index === 0 && fx[d.row.index]){ const g = fx[d.row.index].g; d.cell.styles.fillColor = rgb(g.c); d.cell.styles.textColor = rgb(g.fg === '#fff' ? '#ffffff' : g.fg); d.cell.styles.fontStyle = 'bold' } } });
  const yG = doc.lastAutoTable.finalY;

  /* resumo: Vias por pico, Boulders por setor (mesma ordem da lista) */
  const MODS = [['Via', 'Vias'], ['Boulder', 'Boulders']].filter(([m]) => L.some(r => r.modal === m));
  const corpoP = [], tipoP = [];
  MODS.forEach(([m, t]) => { const R = L.filter(r => r.modal === m);
    corpoP.push([t, R.filter(r => r.tipo === 'Cadena').length, R.filter(r => r.tipo !== 'Cadena').length, R.length]); tipoP.push('mod');
    [...new Set(R.map(r => r.grupo))].forEach(g => { const G = R.filter(r => r.grupo === g), c = G.filter(r => r.tipo === 'Cadena').length;
      corpoP.push(['   ' + g, c, G.length - c, G.length]); tipoP.push('') }) });
  doc.autoTable({ startY:49, margin:{left:W / 2 + 2, right:M}, head:[['Pico / setor', 'Cadenas', 'Pegões', 'Total']], body:corpoP,
    theme:'grid', styles:{fontSize:9, cellPadding:1.8}, headStyles:{fillColor:VERDE},
    columnStyles:{1:{halign:'center'}, 2:{halign:'center'}, 3:{halign:'center', fontStyle:'bold'}},
    didParseCell:d => { if(d.section === 'body' && tipoP[d.row.index] === 'mod'){ d.cell.styles.fillColor = [226, 236, 230]; d.cell.styles.fontStyle = 'bold' } } });
  const yP = doc.lastAutoTable.finalY;

  /* lista completa: Vias (pico › setor) e depois Boulders (setor › bloco), com linhas de título de grupo */
  let y = Math.max(yG, yP) + 10;
  const corpo = [], meta = [];
  MODS.forEach(([m, t]) => {
    corpo.push([{content:t.toUpperCase(), colSpan:4}]); meta.push({k:'mod'});
    let g0 = null, s0 = null;
    L.filter(r => r.modal === m).forEach(r => {
      if(r.grupo !== g0){ g0 = r.grupo; s0 = null; corpo.push([{content:r.grupo, colSpan:4}]); meta.push({k:'grupo'}) }
      if(r.sub && r.sub !== s0){ s0 = r.sub; corpo.push([{content:(m === 'Via' && !/^setor\b/i.test(r.sub) ? 'Setor ' : '') + r.sub, colSpan:4}]); meta.push({k:'sub'}) }
      corpo.push([(r.n !== '' ? r.n + '. ' : '') + r.nome, r.grau, r.tipo, r.data || '–']); meta.push({k:'r', r});
    });
  });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(20); doc.text('Lista completa', M, y);
  doc.autoTable({ startY:y + 3, margin:{left:M, right:M},
    head:[['Boulder / Via', 'Grau', 'Tipo', 'Data']], body:corpo,
    theme:'plain', styles:{fontSize:8.5, cellPadding:1.6, overflow:'linebreak'}, headStyles:{fillColor:VERDE, textColor:255},
    columnStyles:{0:{cellWidth:'auto'}, 1:{cellWidth:16, halign:'center', fontStyle:'bold'}, 2:{cellWidth:18, halign:'center'}, 3:{cellWidth:22}},
    didParseCell:d => { if(d.section !== 'body') return; const x = meta[d.row.index]; if(!x) return;
      if(x.k === 'mod'){ d.cell.styles.fillColor = VERDE; d.cell.styles.textColor = 255; d.cell.styles.fontStyle = 'bold'; d.cell.styles.fontSize = 10.5; return }
      if(x.k === 'grupo'){ d.cell.styles.fillColor = [214, 229, 220]; d.cell.styles.textColor = VERDE; d.cell.styles.fontStyle = 'bold'; d.cell.styles.fontSize = 9.5; return }
      if(x.k === 'sub'){ d.cell.styles.fillColor = [244, 247, 245]; d.cell.styles.textColor = 70; d.cell.styles.fontStyle = 'bolditalic'; return }
      const r = x.r; if(d.column.index === 0) d.cell.styles.cellPadding = {top:1.6, bottom:1.6, left:6, right:1.6};
      if(d.column.index === 2){ d.cell.styles.fillColor = r.tipo === 'Cadena' ? CAD : PEG; d.cell.styles.textColor = r.tipo === 'Cadena' ? 255 : 27; d.cell.styles.fontStyle = 'bold' }
      if(d.column.index === 1 && r.faixa >= 0){ const g = D.grades[r.faixa]; d.cell.styles.fillColor = rgb(g.c); d.cell.styles.textColor = rgb(g.fg === '#fff' ? '#ffffff' : g.fg) } } });

  /* rodapé com página */
  const n = doc.getNumberOfPages();
  for(let i = 1; i <= n; i++){ doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(120);
    doc.text('AEP · Associação de Escalada do Planalto Central', M, 290); doc.text(`Página ${i} de ${n}`, W - M, 290, {align:'right'}) }
  doc.save(arq(u, 'pdf'));
}

/* ---------- caixa "Exportar" no Perfil ---------- */
async function perfil(el, u){
  el.innerHTML = `<div class="card"><div class="row" style="align-items:center;gap:12px;flex-wrap:wrap">
    <div style="flex:1 1 260px"><h3 style="margin:0">Relatório de Cadenas e Pegões</h3><p class="small mute" style="margin:4px 0 0" id="ex-info">Contando suas marcações…</p></div>
    <button class="btn" type="button" id="ex-csv" disabled>Baixar CSV</button>
    <button class="btn ghost" type="button" id="ex-pdf" disabled>Baixar PDF</button></div>
    <p class="small" id="ex-msg" role="status" style="margin:8px 0 0"></p></div>`;
  const info = el.querySelector('#ex-info'), msg = el.querySelector('#ex-msg'), bc = el.querySelector('#ex-csv'), bp = el.querySelector('#ex-pdf');
  let L = [];
  try{ L = await linhas(u) }catch(e){ info.textContent = 'Não foi possível ler suas marcações.'; return }
  if(!L.length){ info.textContent = 'Você ainda não marcou cadenas ou pegões. Marque nos croquis digitais e volte aqui para exportar.'; return }
  info.textContent = `${L.length} ${L.length === 1 ? 'ascensão marcada' : 'ascensões marcadas'} nos croquis digitais. CSV abre no Excel/Planilhas; PDF traz resumo por grau, pico e setor e a lista completa.`;
  bc.disabled = bp.disabled = false;
  bc.onclick = () => { csv(u, L); msg.textContent = '' };
  bp.onclick = async () => { bp.disabled = true; const t = bp.textContent; bp.textContent = 'Gerando…'; msg.textContent = '';
    try{ await pdf(u, L) }catch(e){ console.error(e); msg.textContent = 'Não foi possível gerar o PDF (precisa de internet para carregar o gerador). O CSV funciona sem internet.' }
    bp.disabled = false; bp.textContent = t };
}

window.AEP_EXPORT = { linhas, csv, pdf, perfil, posicao, picoNome, ORDEM_VIAS, ORDEM_BOULDERS };
})();
