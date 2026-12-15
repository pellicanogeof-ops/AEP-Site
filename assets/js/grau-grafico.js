/* Minhas análises › "Por grau" (Marcelo, 15/12/2026).
   Gráfico de barras: eixo x = graus (só os que existem nos croquis escolhidos), eixo y = nº de cadenas e/ou pegões.
   Boulders | Vias; árvore para escolher croquis e setores/blocos (Vias: pico › setor; Boulders: setor › bloco);
   Cadenas | Pegões | Ambos (empilhado). Graus com faixa (V4/5, 7a/b) contam no menor; Projeto e "?" ficam de fora.
   Uso: AEP_GRAU(el, u)     — marcações do usuário neste aparelho (Minhas análises);
        AEP_GRAU(el, fonte) — fonte(setor) → {idDaLinha: [{s:'cadena'|'pegao', q:escalador}]} (AEP › Análises, todos). */
(function(){
const D = window.AEP_DATA, U = window.AEP_UTIL, X = window.AEP_EXPORT, esc = U.esc;
const fmt = n => Number(n).toLocaleString('pt-BR');

/* grau → {k: ordem, l: rótulo}; null = sem grau */
function grau(g, via){
  const s = String(g == null ? '' : g).trim().toLowerCase();
  if(!via){ const m = s.match(/^v(\d+)/); return m ? {k:+m[1], l:'V' + (+m[1])} : null }
  const m = s.match(/^(\d+)([abc]?)(\+?)/); if(!m) return null;
  return {k:+m[1] * 10 + ({'':0, a:1, b:2, c:3})[m[2]] + (m[3] ? .5 : 0), l:m[1] + m[2] + m[3]};
}

async function montar(el, u){
  const fonte = typeof u === 'function' ? u : sec => { const S = AEP_SENDS.forUser(u, sec), o = {}; for(const id in S) o[id] = [{s:S[id] && S[id].s}]; return o };
  /* árvore: grupos (pico ou setor) › folhas (setor ou bloco), cada folha com as linhas e as marcações */
  const arv = {true:[], false:[]};
  for(const sec of D.sectors){
    let cq; try{ cq = await AEP_SENDS.croqui(sec) }catch(e){ continue }
    const via = !!sec.sport, F = fonte(sec) || {}, j = cq.data;
    const nomeG = via && X ? X.picoNome(sec) : sec.nome, pos = X ? X.posicao(sec) : 0;
    let G = arv[via].find(g => g.nome === nomeG);
    if(!G){ G = {nome:nomeG, pos, folhas:[]}; arv[via].push(G) }
    const partes = via ? (j.sectors || []).map(s => [s.name, (s.blocks || []).flatMap(b => b.problems || [])])
                       : (j.blocks || []).concat(j.groups || []).map(b => [b.name || 'Sem nome', b.problems || []]);
    for(const [nome, ps] of partes){
      const linhas = [], marcas = [];
      ps.forEach(p => { const g = grau(p.grade, via); if(!g) return; linhas.push(g);
        (F[p.id] || []).forEach(v => { if(v && (v.s === 'cadena' || v.s === 'pegao')) marcas.push({g, s:v.s, q:v.q}) }) });
      if(linhas.length) G.folhas.push({nome, linhas, marcas});
    }
  }
  for(const k of [true, false]){ arv[k] = arv[k].filter(g => g.folhas.length).sort((a, b) => a.pos - b.pos) }

  const n = x => x.marcas.length;
  const st = { via: arv[false].some(g => g.folhas.some(n)) || !arv[true].some(g => g.folhas.some(n)) ? false : true, modo:'ambos', sel:{true:new Set(), false:new Set()}, aberto:new Set() };
  for(const k of [true, false]) arv[k].forEach((g, gi) => g.folhas.forEach((f, fi) => st.sel[k].add(gi + '|' + fi)));

  el.innerHTML = `<div class="gg">
    <div class="gg-top">
      <div class="gg-seg" role="group" aria-label="Modalidade"><button type="button" data-via="0">Boulders</button><button type="button" data-via="1">Vias</button></div>
      <div class="gg-seg" role="group" aria-label="Mostrar"><button type="button" data-modo="cadena">Cadenas</button><button type="button" data-modo="pegao">Pegões</button><button type="button" data-modo="ambos">Ambos</button></div>
    </div>
    <div class="gg-body"><div class="gg-chart" aria-live="polite"></div>
      <div class="gg-tree"><div class="gg-th"><b>Croquis e setores</b><span><button type="button" data-tudo="1">Todos</button> · <button type="button" data-tudo="0">Nenhum</button></span></div><div class="gg-list"></div></div></div>
  </div>`;
  const $ = s => el.querySelector(s);

  function arvore(){
    const via = st.via, sel = st.sel[via];
    $('.gg-list').innerHTML = arv[via].length ? arv[via].map((g, gi) => {
      const ks = g.folhas.map((f, fi) => gi + '|' + fi), on = ks.filter(k => sel.has(k)).length, ab = st.aberto.has(via + '|' + gi);
      const tg = g.folhas.reduce((a, f) => a + n(f), 0);
      return `<div class="gg-g"><div class="gg-row"><button type="button" class="gg-ar${ab ? ' open' : ''}" data-ab="${gi}" aria-expanded="${ab}" aria-label="Abrir ${esc(g.nome)}">›</button>
        <label><input type="checkbox" data-g="${gi}" ${on === ks.length ? 'checked' : ''} ${on && on < ks.length ? 'data-meio="1"' : ''}> ${esc(g.nome)}</label><span class="gg-n">${tg || ''}</span></div>
        <div class="gg-f"${ab ? '' : ' hidden'}>${g.folhas.map((f, fi) => `<div class="gg-row sub"><label><input type="checkbox" data-f="${gi}|${fi}" ${sel.has(gi + '|' + fi) ? 'checked' : ''}> ${esc(f.nome)}</label><span class="gg-n">${n(f) || ''}</span></div>`).join('')}</div></div>`;
    }).join('') : '<p class="mute small">Nenhum croqui digital nesta modalidade.</p>';
    el.querySelectorAll('input[data-meio]').forEach(i => i.indeterminate = true);
  }

  function grafico(){
    const via = st.via, sel = st.sel[via], escala = new Map(), c = new Map(), p = new Map(), quem = new Set();
    arv[via].forEach((g, gi) => g.folhas.forEach((f, fi) => { if(!sel.has(gi + '|' + fi)) return;
      f.linhas.forEach(x => escala.set(x.k, x.l));
      f.marcas.forEach(m => { const M = m.s === 'cadena' ? c : p; M.set(m.g.k, (M.get(m.g.k) || 0) + 1); if(m.q != null && (st.modo === 'ambos' || st.modo === m.s)) quem.add(m.q) }) }));
    const ks = [...escala.keys()].sort((a, b) => a - b);
    if(!ks.length){ $('.gg-chart').innerHTML = '<div class="gg-vazio">Escolha ao menos um croqui ou setor na lista.</div>'; return }
    const mc = st.modo !== 'pegao', mp = st.modo !== 'cadena';
    const val = k => (mc ? c.get(k) || 0 : 0) + (mp ? p.get(k) || 0 : 0);
    const tc = ks.reduce((a, k) => a + (c.get(k) || 0), 0), tp = ks.reduce((a, k) => a + (p.get(k) || 0), 0);
    const max = Math.max(1, ...ks.map(val)), passo = max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : Math.ceil(max / 50) * 10, topo = Math.ceil(max / passo) * passo;
    const L = 34, B = 40, T = 18, H = 230, w = Math.max(24, Math.min(46, 640 / ks.length)), W = L + ks.length * w + 10, y = v => T + H - v / topo * H;
    let svg = '';
    for(let v = 0; v <= topo; v += passo) svg += `<line x1="${L}" x2="${W - 6}" y1="${y(v)}" y2="${y(v)}" class="gg-gr"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="gg-ty">${v}</text>`;
    ks.forEach((k, i) => {
      const x = L + i * w, bw = w * .68, bx = x + (w - bw) / 2, lb = escala.get(k), cc = mc ? c.get(k) || 0 : 0, pp = mp ? p.get(k) || 0 : 0;
      const B0 = U.band(via ? lb : 'V' + k), cor = B0 ? B0.c : '#999';
      const tip = `${lb}: ${[mc ? cc + ' cadena' + (cc === 1 ? '' : 's') : '', mp ? pp + ' ' + (pp === 1 ? 'pegão' : 'pegões') : ''].filter(Boolean).join(', ')}`;
      if(cc) svg += `<rect x="${bx}" y="${y(cc)}" width="${bw}" height="${H + T - y(cc)}" rx="2" style="fill:var(--cad)" data-tip="${esc(tip)}"/>`;
      if(pp) svg += `<rect x="${bx}" y="${y(cc + pp)}" width="${bw}" height="${y(cc) - y(cc + pp)}" rx="2" style="fill:var(--peg)" data-tip="${esc(tip)}"/>`;
      if(cc + pp) svg += `<text x="${x + w / 2}" y="${y(cc + pp) - 4}" text-anchor="middle" class="gg-v">${cc + pp}</text>`;
      svg += `<rect x="${x}" y="${T}" width="${w}" height="${H}" fill="transparent" data-tip="${esc(tip)}"/>`;
      svg += `<rect x="${x + 2}" y="${T + H + 3}" width="${w - 4}" height="4" rx="2" style="fill:${cor}"/>`;
      svg += `<text x="${x + w / 2}" y="${T + H + 22}" text-anchor="middle" class="gg-tx">${esc(lb)}</text>`;
    });
    svg += `<line x1="${L}" x2="${W - 6}" y1="${T + H}" y2="${T + H}" class="gg-ax"/><text x="${L + (W - L) / 2}" y="${T + H + B - 2}" text-anchor="middle" class="gg-ty">grau</text>`;
    const leg = [mc ? `<span><span class="sw" style="background:var(--cad)"></span>Cadenas <b>${fmt(tc)}</b></span>` : '', mp ? `<span><span class="sw" style="background:var(--peg)"></span>Pegões <b>${fmt(tp)}</b></span>` : '', typeof u === 'function' ? `<span>Escaladores <b>${fmt(quem.size)}</b></span>` : ''].join('');
    $('.gg-chart').innerHTML = `<div class="legend gg-leg">${leg}</div><div class="gg-sc"><svg viewBox="0 0 ${W} ${T + H + B}" width="${W}" height="${T + H + B}" role="img" aria-label="Envios por grau">${svg}</svg></div>
      ${tc + tp ? '' : `<p class="mute small" style="margin:8px 0 0">Nenhum envio nos croquis escolhidos.</p>`}`;
  }

  function desenha(){
    el.querySelectorAll('[data-via]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.via === (st.via ? '1' : '0'))));
    el.querySelectorAll('[data-modo]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modo === st.modo)));
    arvore(); grafico();
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return;
    if(b.dataset.via){ st.via = b.dataset.via === '1'; desenha() }
    else if(b.dataset.modo){ st.modo = b.dataset.modo; desenha() }
    else if(b.dataset.ab != null){ const k = st.via + '|' + b.dataset.ab; st.aberto.has(k) ? st.aberto.delete(k) : st.aberto.add(k); arvore() }
    else if(b.dataset.tudo){ const s = st.sel[st.via]; s.clear(); if(b.dataset.tudo === '1') arv[st.via].forEach((g, gi) => g.folhas.forEach((f, fi) => s.add(gi + '|' + fi))); desenha() }
  });
  el.addEventListener('change', e => {
    const i = e.target, s = st.sel[st.via];
    if(i.dataset.f){ i.checked ? s.add(i.dataset.f) : s.delete(i.dataset.f) }
    else if(i.dataset.g != null){ const gi = +i.dataset.g; arv[st.via][gi].folhas.forEach((f, fi) => i.checked ? s.add(gi + '|' + fi) : s.delete(gi + '|' + fi)) }
    else return;
    desenha();
  });
  desenha();
}
window.AEP_GRAU = montar;

const css = document.createElement('style');
css.textContent = `
.gg-top{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;margin:4px 0 14px}
.gg-seg{display:inline-flex;border:1px solid var(--line,#ddd);border-radius:20px;overflow:hidden}
.gg-seg button{min-height:36px;padding:0 14px;border:0;background:transparent;color:inherit;font:600 15px "Source Sans 3",sans-serif;cursor:pointer}
.gg-seg button+button{border-left:1px solid var(--line,#ddd)}
.gg-seg button[aria-pressed=true]{background:var(--brand);color:#fff}
.gg-body{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:18px;align-items:start}
.gg-sc{overflow-x:auto;-webkit-overflow-scrolling:touch}
.gg-sc svg{display:block;max-width:none}
.gg-leg{margin:0 0 6px}
.gg-gr{stroke:var(--line,#e3e3e3);stroke-width:1}
.gg-ax{stroke:#888;stroke-width:1}
.gg-ty{font:12px "Source Sans 3",sans-serif;fill:#7a817c}
.gg-tx{font:600 12px "Source Sans 3",sans-serif;fill:currentColor}
.gg-v{font:700 12px Archivo,sans-serif;fill:currentColor}
.gg-vazio{min-height:200px;display:grid;place-items:center;text-align:center;color:#7a817c}
.gg-tree{border:1px solid var(--line,#e3e3e3);border-radius:10px;padding:10px 10px 6px;max-height:360px;overflow:auto}
.gg-th{display:flex;justify-content:space-between;align-items:baseline;gap:6px;margin-bottom:6px;font-size:14px}
.gg-th button{border:0;background:none;padding:0;color:var(--brand);font:600 14px "Source Sans 3",sans-serif;cursor:pointer;text-decoration:underline}
.gg-row{display:flex;align-items:center;gap:4px;min-height:32px;font-size:15px}
.gg-row label{flex:1;display:flex;align-items:center;gap:6px;cursor:pointer;line-height:1.2}
.gg-row input{width:18px;height:18px;flex:none}
.gg-row.sub{padding-left:30px;font-size:14px}
.gg-n{font:700 13px Archivo,sans-serif;color:#7a817c;min-width:22px;text-align:right}
.gg-ar{width:26px;height:26px;border:0;background:none;cursor:pointer;font-size:18px;line-height:1;color:inherit;transition:transform .15s;flex:none}
.gg-ar.open{transform:rotate(90deg)}
@media (max-width:820px){ .gg-body{grid-template-columns:1fr} .gg-tree{max-height:280px} }`;
document.head.appendChild(css);
})();
