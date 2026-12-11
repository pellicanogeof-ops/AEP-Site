/* Gráficos simples em HTML/CSS (sem bibliotecas), usados nas páginas de análise. */
(function(){
const {esc, band} = window.AEP_UTIL;
const D = window.AEP_DATA;
const fmt = n => Number(n).toLocaleString('pt-BR');
const pct = (a,b) => b ? Math.round(a/b*100) : 0;

/* barras horizontais por faixa de grau. rows: [{grade, a, b?}] a=cadena, b=pegão */
function gradeBars(counts, opts={}){
  const max = opts.max || Math.max(1, ...counts.map(c=>(c.a||0)+(c.b||0)+(c.rest||0)));
  return `<div class="bars">${D.grades.map((g,i)=>{const c=counts[i]||{a:0,b:0}; const tot=(c.a||0)+(c.b||0)+(c.rest||0);
    const segs=[[c.a,'var(--cad)','cadena'],[c.b,'var(--peg)','pegão']].filter(s=>s[0]>0);
    const label = opts.of ? `${fmt((c.a||0)+(c.b||0))}/${fmt(opts.of[i]||0)}` : fmt((c.a||0)+(c.b||0));
    const bar = opts.solid
      ? `<i style="width:${(c.a||0)/max*100}%;background:${g.c}" data-tip="${g.l}: ${fmt(c.a||0)} cadenas"></i>`
      : segs.map(s=>`<i style="width:${s[0]/max*100}%;background:${s[1]}" data-tip="${g.l}: ${fmt(s[0])} ${s[2]}"></i>`).join('');
    return `<div class="brow"><span class="chip" style="background:${g.c};color:${g.fg}">${g.l}</span><div class="bar" style="background:var(--line)">${bar}</div><span class="n">${label}</span></div>`}).join('')}</div>`;
}
/* colunas verticais de uma série (ex.: por mês) */
function columns(labels, values, color='var(--brand)', unit=''){
  const max=Math.max(1,...values);
  return `<div class="vbars">${values.map((v,i)=>`<div class="vb" data-tip="${esc(labels[i])}: ${fmt(v)}${unit}"><span class="v">${fmt(v)}</span><i style="height:${v/max*82}%;background:${color}"></i></div>`).join('')}</div>
    <div class="vlabels">${labels.map(l=>`<span>${esc(l)}</span>`).join('')}</div>`;
}
/* lê marcações de um usuário em todos os setores e devolve estatísticas */
async function userStats(u){
  const out={ cad:0, peg:0, faixa:D.grades.map(()=>({a:0,b:0})), total:D.grades.map(()=>0), setores:[], meses:{} };
  for(const s of D.sectors){
    let cq; try{ cq=await AEP_SENDS.croqui(s) }catch(e){ continue }
    const S=AEP_SENDS.forUser(u,s); let c=0,p=0;
    cq.problems.forEach(pr=>{ const B=band(pr.grade); if(B) out.total[B.k]++ });
    for(const [id,v] of Object.entries(S)){ const pr=cq.byId[id]; if(!pr) continue; const B=band(pr.grade), k=B?B.k:-1;
      if(v.s==='cadena'){c++; if(k>=0) out.faixa[k].a++} else if(v.s==='pegao'){p++; if(k>=0) out.faixa[k].b++}
      const m=(v.at||'').slice(0,7); if(m) out.meses[m]=(out.meses[m]||0)+1; }
    out.cad+=c; out.peg+=p; out.setores.push({s, c, p, n:cq.problems.length});
  }
  return out;
}
window.AEP_CHARTS = { gradeBars, columns, userStats, fmt, pct };
})();
