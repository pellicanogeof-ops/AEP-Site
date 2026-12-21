/**
 * AEP – "Entrar" do site (versão online). Roda na conta aepescalada@gmail.com.
 * Passo a passo para instalar: ferramentas/LEIA-ME.md (seção "Entrar online").
 *
 * O site envia (POST, texto JSON):
 *   Cadastro: { acao:'cadastro', nome, email, cidade, nascimento: 'dd/mm/aaaa', silencioso }
 *   Entrar:   { acao:'entrar', email, aep }  → confere o número + e-mail na aba "Números AEP" (ver entrarNumero)
 *   Pix:      { acao:'pix', nome, email, cidade, nascimento, comprovante (base64), tipo } → acesso de 30 dias (ver pedidoPix)
 * O script:
 *   1. confere o e-mail nas 4 planilhas da pasta 1-WEBSITE / Associados (ver lerAssociados);
 *   2. decide a situação (revisão do login, Marcelo 21/12/2026):
 *        Associados Anual e CBEscalada: acesso completo por 365 dias; "vencendo" (alerta amarelo) nos últimos 15 dias, ainda com acesso;
 *        Associados Mensais: acesso completo no mês; "vencendo" nos últimos 5 dias, ainda com acesso;
 *        Não-Associados Mensais: acesso completo por 30 dias;  só cadastro (fora das planilhas): só PDFs;  vencida: só PDFs;
 *   3. envia o e-mail de aepescalada@gmail.com: com acesso (em dia ou vencendo) → número AEP; vencida → link para renovar;
 *   4. grava o que a pessoa preencheu na planilha "AEP – Acessos ao site";
 *   5. devolve a situação ao site (com acesso abre os croquis digitais; os demais baixam os PDFs).
 * silencioso = true: o site só está conferindo uma sessão já aberta (sem e-mail e sem nova linha na planilha).
 */
const PASTA_ASSOCIADOS_ID = '18xBenrBTmf_3JQCVS7SfXch8eljGOGp7';   // 1-WEBSITE / Associados (planilhas do script Gestão Associados AEP)
const PLANILHAS_ASSOCIADOS = [['Associados Anual', 'anual'], ['Associados Anual CBEscalada', 'cbescalada'], ['Associados Mensais', 'mensal'], ['Não-Associados Mensais', '30 dias']];   // Não-Associados Mensais = acesso completo ao site e app por 30 dias (Marcelo, 21/12/2026)
const PASTA_ANTIGA = '1-SITE_ACCESS';   // até 15/12/2026; organizarPastas() leva tudo para 1-WEBSITE
const ARQUIVO = 'AEP - Acesso ao site';
const LINK_RENOVAR = 'https://docs.google.com/forms/d/e/1FAIpQLSd4h1lokAIYbH77uzdewSRfDnBc67HDL4qIfmXUzHtwbqYYGQ/viewform';
const SITE_URL = 'https://aepescalada.org.br/';   // endereço do site (botões dos e-mails)
const DIAS_AVISO = 15;             // "vencendo" = faltam até 15 dias (anual e CBEscalada), igual às planilhas de associados
const DIAS_AVISO_MENSAL = 5;       // mensal: faltam até 5 dias
const LIMITE_EMAILS_POR_DIA = 80;  // a conta Gmail gratuita envia até 100 por dia
const PRIMEIRO_NUMERO = 124;       // AEP-0123 é o usuário de demonstração do site
const FUSO = 'America/Sao_Paulo';
/* situações com acesso completo (croquis digitais, marcações, contribuições): em dia e vencendo (alerta amarelo) */
const temAcesso = s => s === 'ok' || s === 'vencendo';

function doPost(e) {
  /* velocidade (16/12/2026): "minhas" (puxar as marcações do associado, a cada página aberta) só LÊ a planilha,
     então não entra na fila. Antes esperava atrás de todo cadastro, login e envio de marcações de qualquer pessoa. */
  let d;
  try { d = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) { return json({ status: 'erro', erro: 'dados' }); }
  if (d.acao === 'minhas') {
    try { return json(minhasMarcas(d)); } catch (err) { console.error(err); return json({ ok: false, erro: String(err) }); }
  }
  /* velocidade (19/12/2026): contribuição não espera na fila inteira. Conferir o associado e gravar as fotos no Drive
     (a parte lenta) acontece fora da fila; só o limite do dia e a linha nova na planilha entram nela (receberContribuicao). */
  if (d.acao === 'contrib') {
    try {
      const email = String(d.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ status: 'erro', erro: 'email' });
      return json(receberContribuicao(d, email));
    } catch (err) { console.error(err); return json({ ok: false, erro: String(err) }); }
  }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (d.acao === 'entrar') return json(entrarNumero(d));
    if (d.acao === 'marcas') return json(receberMarcas(d));
    const email = String(d.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ status: 'erro', erro: 'email' });
    if (d.acao === 'pix') return json(pedidoPix(d, email));
    const nome = String(d.nome || '').trim().slice(0, 120);
    if (nome) try { vincularPorNome(email, nome); } catch (e) { console.error(e); }   // associado sem e-mail na planilha: acha pelo nome completo
    const r = situacao(email);
    const out = { status: r.status, plano: r.plano || '', venc: r.venc || '', dias: r.dias };
    if (temAcesso(r.status)) out.aep = numeroAep(email, r.nome || nome);
    if (out.aep) registrarAparelho(out.aep, d.dispositivo);
    if (d.silencioso) return json(out);

    let enviado = 'não';
    if (r.status !== 'nao-associado' && (r.plano !== '30 dias' || r.status === 'ok') && podeEnviar(email, r.status)) {
      enviarEmail(email, nome || r.nome, r, out.aep);
      enviado = 'sim';
    }
    out.email = enviado === 'sim';
    const linha = [
      new Date(), limpar(nome), email, limpar(d.cidade), limpar(d.nascimento),
      { ok: 'Em dia', vencendo: 'Vencendo', vencido: 'Vencida', 'sem-data': 'Sem data', 'nao-associado': 'Não associado' }[r.status] || r.status,
      r.plano || '', r.venc ? r.venc.split('-').reverse().join('/') : '', out.aep || '', enviado, 'Cadastro'];
    /* cadastro feito no app instalado → "AEP – Acessos ao app"; no navegador → "AEP – Acessos ao site" */
    if (d.origem === 'app') registrarNoApp(linha, d);
    else planilhaAcessos().getSheetByName('Acessos').appendRow(linha);
    try { CacheService.getScriptCache().remove('an-usuarios'); PropertiesService.getScriptProperties().setProperty('an-usuarios', JSON.stringify(usuariosAnalise())); } catch (e) { console.error(e); }   // Análises já mostra o novo cadastro
    return json(out);
  } catch (err) {
    console.error(err);
    return json({ status: 'erro', erro: String(err) });
  } finally { lock.releaseLock(); }
}
/* GET: ?noticias=1 → as 3 publicações mais recentes do Instagram (página Notícias do site);
   sem parâmetro → mostra se o script está no ar */
function doGet(e) {
  if (e && e.parameter && e.parameter.noticias) return json(noticias());
  if (e && e.parameter && e.parameter.contrib) return json({ itens: contribuicoesAprovadas(String(e.parameter.setor || '')) });
  if (e && e.parameter && e.parameter.analises) return json(analises());
  return ContentService.createTextOutput('AEP: Entrar online está funcionando.');
}

/* ---------------- Notícias (Instagram @aepescalada) ----------------
   FEED_INSTAGRAM = endereço do feed JSON do Behold (behold.so, plano grátis), ligado ao Instagram da AEP.
   O script busca o feed no máximo a cada 3 horas e guarda as 3 publicações mais recentes, então o limite
   de visualizações do plano grátis nunca é atingido, por mais visitas que o site tenha. */
const FEED_INSTAGRAM = 'https://feeds.behold.so/MjMijvcL7w72D2CgURhK';
function noticias() {
  const cache = CacheService.getScriptCache(), c = cache.get('noticias');
  if (c) return JSON.parse(c);
  const props = PropertiesService.getScriptProperties();
  let out = { posts: [] };
  if (FEED_INSTAGRAM) {
    try {
      const j = JSON.parse(UrlFetchApp.fetch(FEED_INSTAGRAM, { muteHttpExceptions: true }).getContentText());
      const lista = Array.isArray(j) ? j : (j.posts || []);
      out.posts = lista.slice(0, 3).map(p => {
        const sz = p.sizes || {}, im = (sz.medium || sz.large || sz.full || {}).mediaUrl;
        return { url: p.permalink, data: p.timestamp, tipo: p.mediaType || '',
                 legenda: String(p.prunedCaption || p.caption || '').slice(0, 600),
                 img: im || p.thumbnailUrl || p.mediaUrl || '' };
      }).filter(p => p.url);
      if (out.posts.length) props.setProperty('noticias', JSON.stringify(out));   // última leitura boa
    } catch (err) { console.error('Notícias: ' + err); }
  }
  if (!out.posts.length) out = JSON.parse(props.getProperty('noticias') || '{"posts":[]}');
  cache.put('noticias', JSON.stringify(out), 3 * 3600);
  return out;
}

/* ---------------- situação do associado ---------------- */
function situacao(email) {
  const p = associados()[email];
  const t = acesso30(email);
  if (!p) return t || { status: 'nao-associado' };
  if (t && t.status === 'ok') {   // acesso de 30 dias válido vale mais que uma anuidade vencida ou vencendo
    const a = situacaoAssociado(p);
    return a.status === 'ok' ? a : t;
  }
  return situacaoAssociado(p);
}
function situacaoAssociado(p) {
  const plano = p.plano || 'anual';
  if (!p.venc) return { status: 'sem-data', plano, nome: p.nome };
  if (plano === '30 dias') return acessoAte_(p.venc, p.nome);   // Não-Associados Mensais: acesso completo até o Vencimento (sem fase "vencendo")
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const [y, m, dd] = p.venc.split('-').map(Number);
  const dias = Math.round((new Date(y, m - 1, dd) - hoje) / 864e5);
  const status = dias < 0 ? 'vencido' : dias <= (plano === 'mensal' ? DIAS_AVISO_MENSAL : DIAS_AVISO) ? 'vencendo' : 'ok';
  return { status, plano, venc: p.venc, dias, nome: p.nome };
}
/* lê a planilha (é um .xlsx no Drive: baixa e lê as abas Anual e Mensal). Guarda 10 minutos em cache. */
function associados() {
  const cache = CacheService.getScriptCache(), c = cache.get('assoc'), cn = cache.get('assoc-nome');
  let L, N;
  if (c && cn) { L = JSON.parse(c); N = JSON.parse(cn); } else { const x = lerAssociados(); L = x.L; N = x.N; }
  const vin = vinculos();   // e-mails ligados pelo nome a associados sem e-mail na planilha
  Object.keys(vin).forEach(e => { if (!L[e] && N[vin[e]]) L[e] = N[vin[e]]; });
  return L;
}
/* contagem da página Análises: uma pessoa por e-mail (ou nome, quando não tem e-mail) */
function resumoAssociados() {
  const c = CacheService.getScriptCache().get('assoc-resumo');
  return c ? JSON.parse(c) : lerAssociados().resumo;
}
/* (18/12/2026) lê as 4 planilhas novas da pasta 1-WEBSITE / Associados (criadas pelo script "Gestão Associados AEP"):
     Associados Anual, Associados Anual CBEscalada, Associados Mensais → abas Ativos | Próximo ao Vencimento | Inativos
     Não-Associados Mensais → abas Ativos | Inativos
   Colunas: A Nome | B Email | C Data pagamento | D Vencimento | ...
   A contagem da página Análises é o número de linhas de cada aba (bate com as planilhas).
   O acesso ao site usa a data de Vencimento (coluna D). Não-Associados Mensais (21/12/2026): acesso completo ao site e app
   (croquis digitais, marcações, análises) até o Vencimento, como o acesso de 30 dias; na página Análises contam como não associados. */
function pastaAssociadosNova() {
  let f = null;
  try { f = DriveApp.getFolderById(PASTA_ASSOCIADOS_ID); } catch (e) { console.error('Pasta ' + PASTA_ASSOCIADOS_ID + ': ' + e); }
  if (!f) { const it = pastaDe('raiz').getFoldersByName('Associados'); if (it.hasNext()) f = it.next(); }
  if (!f) throw new Error('Não achei a pasta 1-WEBSITE / Associados.');
  const sub = f.getFoldersByName('Associados');   // se o ID for o da 1-WEBSITE, desce para Associados
  return sub.hasNext() ? sub.next() : f;
}
function lerAssociados() {
  const cache = CacheService.getScriptCache();
  const pasta = pastaAssociadosNova();
  const abrir = nome => { const it = pasta.getFilesByName(nome); return it.hasNext() ? SpreadsheetApp.openById(it.next().getId()) : null; };
  const iso = v => v instanceof Date ? Utilities.formatDate(v, FUSO, 'yyyy-MM-dd') : '';
  const L = {}, N = {}, resumo = { ativos: 0, vencendo: 0, vencidos: 0, naoAssociados: 0 };
  const ABA_RESUMO = { 'Ativos': 'ativos', 'Próximo ao Vencimento': 'vencendo', 'Inativos': 'vencidos' };
  const ativo = p => !!p.venc && p.venc >= Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd');
  const guardar = (email, p) => {
    if (!email) {   // sem e-mail na planilha: guardado pelo nome completo, para o cadastro achar a pessoa pelo nome
      const k = chaveNome(p.nome); if (k.split(' ').length < 2) return;
      const o = N[k]; if (!o || (ativo(p) && !ativo(o))) N[k] = p; return;
    }
    const o = L[email]; if (!o || (ativo(p) && !ativo(o))) L[email] = p;
  };
  PLANILHAS_ASSOCIADOS.forEach(([nome, plano]) => {
    const ss = abrir(nome); if (!ss) { console.warn('Planilha não encontrada: ' + nome); return; }
    ss.getSheets().forEach(sh => {
      const aba = sh.getName(); if (sh.getLastRow() < 2) return;
      sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach(r => {
        const pessoa = String(r[0] || '').trim(), email = String(r[1] || '').trim().toLowerCase();
        if (!pessoa && !email) return;
        if (plano === '30 dias') resumo.naoAssociados++;
        else if (ABA_RESUMO[aba]) resumo[ABA_RESUMO[aba]]++;
        guardar(email, { nome: pessoa || email, plano: plano, venc: iso(r[3]) });
      });
    });
  });
  try { cache.put('assoc', JSON.stringify(L), 600); } catch (e) {}
  try { cache.put('assoc-resumo', JSON.stringify(resumo), 600); } catch (e) {}
  try { cache.put('assoc-nome', JSON.stringify(N), 600); } catch (e) {}
  return { L, N, resumo };
}

/* ---------------- associados sem e-mail na planilha (15/12/2026) ----------------
   Quem não tem e-mail no Controle de Associados é achado pelo NOME COMPLETO digitado no Cadastro
   (sem acento, maiúscula ou espaço extra; todas as palavras iguais). O e-mail do cadastro fica ligado
   a essa pessoa (propriedade "vinculos" do script) e daí em diante vale como se estivesse na planilha.
   Cada pessoa da planilha só pode ser ligada a UM e-mail. Se a AEP preencher o e-mail na planilha, vale o da planilha. */
function chaveNome(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
}
function semEmail() {
  const c = CacheService.getScriptCache().get('assoc-nome');
  return c ? JSON.parse(c) : lerAssociados().N;
}
function vinculos() {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty('vinculos') || '{}');
}
/* liga o e-mail ao associado sem e-mail que tem exatamente este nome. Devolve true se ligou agora ou já estava ligado. */
function vincularPorNome(email, nome) {
  if (associados()[email]) return true;
  const k = chaveNome(nome); if (k.split(' ').length < 2) return false;
  if (!semEmail()[k]) return false;
  const vin = vinculos();
  if (Object.keys(vin).some(e => e !== email && vin[e] === k)) { console.warn('Nome "' + nome + '" já ligado a outro e-mail; ' + email + ' não foi ligado'); return false; }
  vin[email] = k;
  PropertiesService.getScriptProperties().setProperty('vinculos', JSON.stringify(vin));
  console.log('Associado sem e-mail na planilha ligado pelo nome: ' + nome + ' → ' + email);
  return true;
}
/* Rode UMA VEZ no editor depois de implantar: revê os cadastros "Não associado" das planilhas de acesso (site e app).
   Quem agora é achado pelo nome ganha situação, número AEP e o e-mail automático, e a linha é corrigida. */
function revisarNaoAssociados() {
  const ST = { ok: 'Em dia', vencendo: 'Vencendo', vencido: 'Vencida', 'sem-data': 'Sem data', 'nao-associado': 'Não associado' };
  const folhas = [planilhaAcessos().getSheetByName('Acessos')];
  try { folhas.push(planilhaApp().getSheetByName('Acessos')); } catch (e) { console.error(e); }
  let n = 0;
  folhas.forEach(sh => {
    const v = sh.getDataRange().getValues();
    for (let i = 1; i < v.length; i++) {
      const nome = String(v[i][1] || ''), email = String(v[i][2] || '').trim().toLowerCase();
      if (String(v[i][5]) !== 'Não associado' || !email || !vincularPorNome(email, nome)) continue;
      const r = situacao(email);
      if (r.status === 'nao-associado') continue;
      const aep = temAcesso(r.status) ? numeroAep(email, r.nome || nome) : '';
      let enviado = String(v[i][9] || 'não');
      if ((r.plano !== '30 dias' || r.status === 'ok') && podeEnviar(email, r.status)) { enviarEmail(email, r.nome || nome, r, aep); enviado = 'sim'; }
      sh.getRange(i + 1, 6, 1, 5).setValues([[ST[r.status] || r.status, r.plano || '', r.venc ? r.venc.split('-').reverse().join('/') : '', aep, enviado]]);
      console.log('Corrigido: ' + nome + ' (' + email + ') → ' + (ST[r.status] || r.status) + (aep ? ' · ' + aep : '') + ' · e-mail ' + enviado);
      n++;
    }
  });
  CacheService.getScriptCache().remove('numeros');
  try { atualizarAnalises(); } catch (e) { console.error(e); }
  console.log(n + ' cadastro(s) corrigido(s).');
}

/* ---------------- número AEP: um por e-mail, fixo, guardado na aba "Números AEP" ---------------- */
function numeroAep(email, nome) {
  const sh = planilhaAcessos().getSheetByName('Números AEP');
  const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (String(v[i][1]).toLowerCase() === email) return String(v[i][0]);
  let max = PRIMEIRO_NUMERO - 1;
  for (let i = 1; i < v.length; i++) { const m = String(v[i][0]).match(/(\d+)$/); if (m) max = Math.max(max, Number(m[1])); }
  const n = 'AEP-' + ('000' + (max + 1)).slice(-4);
  sh.appendRow([n, email, limpar(nome), new Date()]);
  return n;
}

/* ---------------- planilha na pasta 1-SITE_ACCESS (criada sozinha na primeira vez) ---------------- */
function planilhaAcessos() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('planilhaAcessos'), ss = null;
  if (id) try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  if (!ss) {
    const pasta = pastaDe('acesso'), arqs = pasta.getFilesByName(ARQUIVO);
    if (arqs.hasNext()) ss = SpreadsheetApp.openById(arqs.next().getId());
    else { ss = SpreadsheetApp.create(ARQUIVO); DriveApp.getFileById(ss.getId()).moveTo(pasta); }
    props.setProperty('planilhaAcessos', ss.getId());
  }
  aba(ss, 'Acessos', ['Data e hora', 'Nome', 'E-mail', 'Cidade/País', 'Data de nascimento', 'Situação da anuidade', 'Plano', 'Vencimento', 'Nº AEP', 'E-mail enviado']);
  const ac = ss.getSheetByName('Acessos');
  if (ac && !ac.getRange(1, 11).getValue()) ac.getRange(1, 11).setValue('Forma').setFontWeight('bold');   // Entrar (nº AEP) ou Cadastro
  aba(ss, 'Números AEP', ['Nº AEP', 'E-mail', 'Nome', 'Criado em']);
  if (!ss.getSheetByName(ABA_30)) {
    const sh = aba(ss, ABA_30, COLS_30), st = sh.getRange('C2:C');
    st.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Pendente', 'Aprovado', 'Recusado'], true).build());
    const regra = (txt, cor) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(txt).setBackground(cor).setRanges([st]).build();
    sh.setConditionalFormatRules([regra('Pendente', '#fff3c4'), regra('Aprovado', '#d7efcf'), regra('Recusado', '#f6d3cf')]);
    sh.getRange('C1').setNote('Confira o Pix no extrato da AEP e mude para "Aprovado": o número AEP é criado, vale 30 dias e vai por e-mail para a pessoa.\n"Recusado" se o pagamento não entrou.');
  }
  const p1 = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (p1 && ss.getSheets().length > 2 && p1.getLastRow() === 0) ss.deleteSheet(p1);
  return ss;
}
function aba(ss, nome, cab) {
  let sh = ss.getSheetByName(nome);
  if (!sh) { sh = ss.insertSheet(nome); sh.appendRow(cab); sh.setFrozenRows(1); sh.getRange(1, 1, 1, cab.length).setFontWeight('bold'); }
  return sh;
}

/* ---------------- e-mail ---------------- */
function enviarEmail(email, nome, r, aep) {
  const fmt = s => s ? s.split('-').reverse().join('/') : '';
  const p = t => '<p style="margin:0 0 12px;font-size:16px;line-height:1.5">' + t + '</p>';
  const botao = (t, h) => '<p style="margin:18px 0"><a href="' + h + '" style="background:#22481a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">' + t + '</a></p>';
  let assunto, corpo;
  if (temAcesso(r.status) && aep) {
    assunto = 'Seu número AEP: ' + aep;
    corpo = p(r.plano === '30 dias' ? 'Seu <b>acesso de 30 dias</b> está ativo (válido até ' + fmt(r.venc) + ').' :
        r.status === 'vencendo' ? 'Sua ' + (r.plano === 'mensal' ? 'mensalidade' : 'anuidade') + ' <b>vence em ' + r.dias + ' dia' + (r.dias === 1 ? '' : 's') + '</b> (' + fmt(r.venc) + '). Até lá o acesso continua completo.' :
        'Sua anuidade está <b>em dia</b>' + (r.venc ? ' (válida até ' + fmt(r.venc) + ')' : ' (plano mensal ativo)') + '.') +
      '<div style="font-size:28px;font-weight:bold;color:#22481a;margin:10px 0 16px;letter-spacing:1px">' + esc(aep) + '</div>' +
      p('Com o seu número AEP você abre os <b>croquis digitais</b> de todos os picos, marca cadenas e pegões e acompanha suas análises. Os croquis originais em PDF também estão liberados.') +
      (r.status === 'vencendo' ? botao('Renovar', LINK_RENOVAR) : '') +
      (SITE_URL ? botao('Abrir o site da AEP', SITE_URL) : '');
  } else if (r.status === 'vencendo') {
    assunto = 'Sua anuidade AEP vence em ' + r.dias + ' dia' + (r.dias === 1 ? '' : 's');
    corpo = p('Sua anuidade vence em <b>' + fmt(r.venc) + '</b> (' + r.dias + ' dia' + (r.dias === 1 ? '' : 's') + ').') +
      p('Por enquanto você pode <b>baixar os croquis em PDF</b>. Os croquis digitais e as análises são liberados quando a anuidade é renovada.') +
      botao('Renovar a anuidade', LINK_RENOVAR);
  } else {
    assunto = 'Sua anuidade AEP está vencida';
    corpo = p(r.venc ? 'Sua anuidade venceu em <b>' + fmt(r.venc) + '</b>.' : 'Não encontramos uma anuidade em dia no seu cadastro.') +
      p('Por enquanto você pode <b>baixar os croquis em PDF</b>. Renove para voltar a usar os croquis digitais e as análises.') +
      botao('Renovar a anuidade', LINK_RENOVAR);
  }
  const html = '<div style="background:#f4f2ec;padding:24px 0;font-family:Arial,sans-serif;color:#18211b"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;padding:28px">' +
    '<h2 style="margin:0 0 16px;color:#22481a">AEP · Associação de Escalada do Planalto Central</h2>' + p('Olá, ' + esc(nome || email) + '!') + corpo +
    '<p style="font-size:13px;color:#5b6660;margin-top:24px">Você recebeu este e-mail porque entrou no site da AEP com este endereço.</p></div></div>';
  MailApp.sendEmail({ to: email, subject: assunto, htmlBody: html, name: 'AEP – Associação de Escalada do Planalto Central' });
}
/* no máximo um e-mail por pessoa e situação a cada 24 h, e um limite diário geral */
function podeEnviar(email, status) {
  const props = PropertiesService.getScriptProperties(), chave = 'env:' + email + ':' + status;
  const ultimo = Number(props.getProperty(chave) || 0);
  if (Date.now() - ultimo < 864e5) return false;
  const hoje = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd');
  const n = props.getProperty('dia') === hoje ? Number(props.getProperty('n') || 0) : 0;
  if (n >= LIMITE_EMAILS_POR_DIA || MailApp.getRemainingDailyQuota() < 1) return false;
  props.setProperties({ dia: hoje, n: String(n + 1), [chave]: String(Date.now()) });
  return true;
}

/* ---------------- Entrar com nome + nº AEP ----------------
   O número vem da aba "Números AEP" (criado no Cadastro de quem está em dia, ou na aprovação do acesso de 30 dias).
   O nome tem de ter pelo menos uma palavra em comum com o nome do cadastro (sem acento, maiúscula ou minúscula). */
function entrarNumero(d) {
  const m = String(d.aep || '').trim().match(/^(?:AEP[-\s]?)?(\d{3,6})$/i);
  if (!m) return { status: 'numero-nao-encontrado' };
  /* Entrar = e-mail + nº AEP (o número funciona como senha; Marcelo, 21/12/2026) */
  const n = 'AEP-' + ('000' + Number(m[1])).slice(-4), dado = String(d.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(dado)) return { status: 'erro', erro: 'email' };
  const v = planilhaAcessos().getSheetByName('Números AEP').getDataRange().getValues();
  let email = '', nomeLista = '';
  for (let i = 1; i < v.length; i++) if (String(v[i][0]).toUpperCase() === n) { email = String(v[i][1]).toLowerCase(); nomeLista = String(v[i][2]); break; }
  if (!email || email !== dado) return { status: 'nao-confere' };   // mesma resposta para número inexistente ou de outro e-mail
  const p = associados()[email];
  const r = situacao(email);
  const out = { status: r.status, plano: r.plano || '', venc: r.venc || '', dias: r.dias, email: email, nome: (p && p.nome) || nomeLista || email };
  if (temAcesso(r.status)) { out.aep = n; registrarAparelho(n, d.dispositivo); }
  if (d.origem === 'app') try { registrarNoApp([new Date(), limpar(out.nome), email, '', '', { ok: 'Em dia', vencendo: 'Vencendo', vencido: 'Vencida', 'sem-data': 'Sem data', 'nao-associado': 'Vencida' }[out.status] || out.status, out.plano || '', out.venc ? out.venc.split('-').reverse().join('/') : '', out.aep || '', 'não', 'Entrar'], d); } catch (e) { console.error(e); }   // login pelo app
  else if (r.status === 'nao-associado') out.status = 'vencido';   // tem número mas saiu da lista
  // Entrar não grava na aba "Acessos" (Marcelo, 13/12/2026: registro só no Cadastro)
  if (out.status === 'vencido' && r.plano !== '30 dias' && podeEnviar(email, out.status)) enviarEmail(email, out.nome, r, '');
  return out;
}
/* ---------------- Aparelhos por número AEP (app/offline, 14/12/2026; implantado por Marcelo em 14/12/2026) ----------------
   O site manda um identificador aleatório por aparelho (localStorage "aep:dispositivo"; não identifica a pessoa).
   Aba "Aparelhos" em "AEP – Acessos ao site": uma linha por número + aparelho, com o primeiro e o último uso.
   Se o mesmo número foi usado em mais de LIMITE_APARELHOS aparelhos nos últimos 30 dias, a coluna "Alerta" marca as linhas
   e a AEP recebe um aviso por e-mail (no máximo 1 por número a cada 7 dias). Nada é bloqueado: a AEP decide o que fazer. */
const LIMITE_APARELHOS = 3;
const ABA_APARELHOS = 'Aparelhos';
function registrarAparelho(numero, dispositivo) {
  try {
    const id = String(dispositivo || '').replace(/[^\w-]/g, '').slice(0, 64);
    if (!numero || !id) return;
    const sh = aba(planilhaAcessos(), ABA_APARELHOS, ['Nº AEP', 'Aparelho', 'Primeiro uso', 'Último uso', 'Usos', 'Alerta']);
    const v = sh.getDataRange().getValues(), agora = new Date(), lim = agora.getTime() - 30 * 864e5;
    let linha = -1;
    for (let i = 1; i < v.length; i++) if (String(v[i][0]) === numero && String(v[i][1]) === id) { linha = i; break; }
    if (linha < 0) { sh.appendRow([numero, id, agora, agora, 1, '']); v.push([numero, id, agora, agora, 1, '']); linha = v.length - 1; }
    else { sh.getRange(linha + 1, 4, 1, 2).setValues([[agora, Number(v[linha][4] || 0) + 1]]); v[linha][3] = agora; }
    const recentes = [];
    for (let i = 1; i < v.length; i++) if (String(v[i][0]) === numero && new Date(v[i][3]).getTime() >= lim) recentes.push(i);
    if (recentes.length <= LIMITE_APARELHOS) return;
    const txt = recentes.length + ' aparelhos em 30 dias';
    recentes.forEach(i => sh.getRange(i + 1, 6).setValue(txt).setBackground('#f6d3cf'));
    const props = PropertiesService.getScriptProperties(), k = 'aparelhos:' + numero;
    if (Date.now() - Number(props.getProperty(k) || 0) > 7 * 864e5 && MailApp.getRemainingDailyQuota() > 0) {
      props.setProperty(k, String(Date.now()));
      MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'AEP: número ' + numero + ' usado em ' + txt,
        htmlBody: '<p>O número <b>' + esc(numero) + '</b> entrou no site em <b>' + txt + '</b> (limite: ' + LIMITE_APARELHOS + ').</p><p>Veja a aba "' + ABA_APARELHOS + '" da planilha "' + ARQUIVO + '". Pode ser a mesma pessoa com celular novo, ou o número compartilhado.</p>',
        name: 'Site da AEP' });
    }
  } catch (e) { console.error('registrarAparelho', e); }
}
function mesmoNome(a, lista) {
  const pal = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z]+/).filter(w => w.length >= 3 && !/^(das?|dos?|del|von)$/.test(w));
  const A = pal(a); if (!A.length) return false;
  return lista.some(b => { const B = pal(b); return A.some(w => B.indexOf(w) >= 0); });
}

/* ---------------- Acesso de 30 dias (R$ 60,00 por Pix) ----------------
   Página Taxas: a pessoa paga o Pix e envia o comprovante pelo site → linha "Pendente" na aba "Acesso 30 dias"
   (planilha "AEP – Acessos ao site") e e-mail de aviso para a conta da AEP.
   A AEP confere o Pix no extrato e muda o Status para "Aprovado" → o script (gatilho aoEditar, criado por instalar())
   cria o número AEP, marca 30 dias de validade e manda o número por e-mail. Daí a pessoa entra com nome + número. */
const ABA_30 = 'Acesso 30 dias';
const COLS_30 = ['ID', 'Pedido em', 'Status', 'Nome', 'E-mail', 'Cidade/País', 'Data de nascimento', 'Comprovante', 'Nº AEP', 'Início', 'Válido até', 'E-mail enviado', 'Observação'];
const DIAS_ACESSO = 30;
const PASTA_COMPROVANTES = 'Acesso 30 dias – comprovantes';
const K = {}; COLS_30.forEach((n, i) => K[n] = i);

function pedidoPix(d, email) {
  const nome = limpar(d.nome).slice(0, 120), tipo = String(d.tipo || '');
  if (!nome || !d.cidade || !/^\d{2}\/\d{2}\/\d{4}$/.test(String(d.nascimento || ''))) return { ok: false, erro: 'dados' };
  if (!d.comprovante || !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(tipo)) return { ok: false, erro: 'comprovante' };
  if (String(d.comprovante).length > 7e6) return { ok: false, erro: 'grande' };
  const props = PropertiesService.getScriptProperties(), hoje = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd'), ch = 'px:' + email;
  const reg = JSON.parse(props.getProperty(ch) || '{}'), n = reg.d === hoje ? reg.n : 0;
  if (n >= 3) return { ok: false, erro: 'limite' };
  props.setProperty(ch, JSON.stringify({ d: hoje, n: n + 1 }));
  const id = 'P' + Utilities.formatDate(new Date(), FUSO, 'yyMMdd-HHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
  const pasta = subpasta('acesso', PASTA_COMPROVANTES, 'pasta:comprovantes');
  const ext = tipo === 'application/pdf' ? '.pdf' : tipo === 'image/png' ? '.png' : tipo === 'image/webp' ? '.webp' : '.jpg';
  const arq = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(String(d.comprovante)), tipo, id + ext));
  const L = COLS_30.map(() => '');
  L[K['ID']] = id; L[K['Pedido em']] = new Date(); L[K['Status']] = 'Pendente'; L[K['Nome']] = nome; L[K['E-mail']] = email;
  L[K['Cidade/País']] = limpar(d.cidade); L[K['Data de nascimento']] = limpar(d.nascimento);
  const sh = planilhaAcessos().getSheetByName(ABA_30);
  sh.appendRow(L);
  sh.getRange(sh.getLastRow(), K['Comprovante'] + 1).setRichTextValue(SpreadsheetApp.newRichTextValue().setText('Ver comprovante').setLinkUrl(arq.getUrl()).build());
  try {   // aviso para a AEP (a própria conta do script)
    MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'Acesso 30 dias: novo comprovante Pix de ' + nome,
      htmlBody: '<p>' + esc(nome) + ' (' + esc(email) + ') enviou um comprovante de Pix de R$ 60,00.</p><p><a href="' + arq.getUrl() + '">Ver comprovante</a> · <a href="' + planilhaAcessos().getUrl() + '">Abrir a planilha</a> (aba "' + ABA_30 + '")</p><p>Confira no extrato e mude o Status para <b>Aprovado</b>: o número AEP vai sozinho por e-mail.</p>' });
  } catch (err) { console.error(err); }
  return { ok: true, id: id };
}
/* acesso de 30 dias mais recente deste e-mail (null se nunca teve um aprovado) */
function acesso30(email) {
  const sh = planilhaAcessos().getSheetByName(ABA_30); if (!sh || sh.getLastRow() < 2) return null;
  const v = sh.getDataRange().getValues(); let fim = null, nome = '';
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][K['E-mail']]).toLowerCase() !== email || String(v[i][K['Status']]).toLowerCase() !== 'aprovado') continue;
    const f = v[i][K['Válido até']]; if (f instanceof Date && (!fim || f > fim)) { fim = f; nome = String(v[i][K['Nome']]); }
  }
  if (!fim) return null;
  return acessoAte_(Utilities.formatDate(fim, FUSO, 'yyyy-MM-dd'), nome);
}
/* acesso de 30 dias (Pix aprovado ou planilha Não-Associados Mensais): em dia até o último dia, depois vencido */
function acessoAte_(venc, nome) {
  const [y, m, dd] = venc.split('-').map(Number);
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const dias = Math.round((new Date(y, m - 1, dd) - hoje) / 864e5);
  return { status: dias < 0 ? 'vencido' : 'ok', plano: '30 dias', venc: venc, dias: dias, nome: nome };
}
/* gatilho "ao editar" da planilha de acessos: Status → Aprovado cria o número e manda o e-mail */
function aoEditar(e) {
  const sh = e.range.getSheet();
  if (sh.getName() !== ABA_30 || e.range.getColumn() > K['Status'] + 1 || e.range.getLastColumn() < K['Status'] + 1) return;
  for (let r = Math.max(2, e.range.getRow()); r <= e.range.getLastRow(); r++) aprovar30(sh, r);
}
function aprovar30(sh, r) {
  const L = sh.getRange(r, 1, 1, COLS_30.length).getValues()[0];
  if (String(L[K['Status']]).toLowerCase() !== 'aprovado' || L[K['Válido até']]) return;
  const email = String(L[K['E-mail']]).trim().toLowerCase(); if (!email) return;
  /* renovação antes de acabar: os 30 dias novos começam no fim do acesso atual */
  const atual = acesso30(email), hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  let ini = hoje;
  if (atual && atual.status === 'ok') { const [y, m, d] = atual.venc.split('-').map(Number); ini = new Date(y, m - 1, d + 1); }
  const fim = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + DIAS_ACESSO - 1);
  const n = numeroAep(email, L[K['Nome']]);
  sh.getRange(r, K['Nº AEP'] + 1, 1, 3).setValues([[n, ini, fim]]);
  sh.getRange(r, K['Início'] + 1, 1, 2).setNumberFormat('dd/mm/yyyy');
  const fmt = dt => Utilities.formatDate(dt, FUSO, 'dd/MM/yyyy');
  const p = t => '<p style="margin:0 0 12px;font-size:16px;line-height:1.5">' + t + '</p>';
  const html = '<div style="background:#f4f2ec;padding:24px 0;font-family:Arial,sans-serif;color:#18211b"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;padding:28px">' +
    '<h2 style="margin:0 0 16px;color:#22481a">AEP · Associação de Escalada do Planalto Central</h2>' + p('Olá, ' + esc(L[K['Nome']] || email) + '!') +
    p('Recebemos o seu Pix. Seu <b>acesso de 30 dias</b> está liberado de <b>' + fmt(ini) + '</b> até <b>' + fmt(fim) + '</b>.') +
    '<div style="font-size:28px;font-weight:bold;color:#22481a;margin:10px 0 16px;letter-spacing:1px">' + esc(n) + '</div>' +
    p('No site da AEP, vá em <b>Entrar</b> e use o seu nome e este número. Você terá os croquis digitais de todos os picos, cadenas e pegões, as análises e os PDFs.') +
    (SITE_URL ? '<p style="margin:18px 0"><a href="' + SITE_URL + 'conta/login.html" style="background:#22481a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">Entrar no site</a></p>' : '') +
    '<p style="font-size:13px;color:#5b6660;margin-top:24px">Você recebeu este e-mail porque pagou o acesso de 30 dias no site da AEP.</p></div></div>';
  let ok = 'não';
  try { MailApp.sendEmail({ to: email, subject: 'Seu acesso AEP de 30 dias: ' + n, htmlBody: html, name: 'AEP – Associação de Escalada do Planalto Central' }); ok = 'sim'; } catch (err) { console.error(err); }
  sh.getRange(r, K['E-mail enviado'] + 1).setValue(ok);
}

/* rode esta função UMA vez no editor (botão Executar) para autorizar o script e criar a pasta e a planilha.
   Rode de novo depois de colar uma versão nova: ela cria o que faltar (aba "Acesso 30 dias" e o gatilho de aprovação). */
function instalar() {
  const ss = planilhaAcessos();
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'aoEditar'))
    ScriptApp.newTrigger('aoEditar').forSpreadsheet(ss).onEdit().create();
  planilhaMarcas(); planilhaApp();   // cria (e na 1ª vez copia as marcações antigas)
  garantirGatilhoAnalises(); atualizarAnalises();
  console.log('Planilha de contribuições: ' + planilhaContrib().getUrl());
  const n = Object.keys(associados()).length;
  console.log('Planilha de acessos: ' + ss.getUrl() + ' · associados lidos: ' + n + ' · e-mails restantes hoje: ' + MailApp.getRemainingDailyQuota());
}

/* ---------------- Contribuições aos croquis (Perfil › Contribuições ao croqui e "Sugerir atualização") ----------------
   Só associado em dia envia. Tipos: Boulder (novo boulder, PEP Boulders e Serra do Pouso Alto), Via (via esportiva nova)
   e Atualização (nova graduação, nome, foto com a linha ou comentário de uma linha que já existe).
   Cada envio vira uma linha na planilha "AEP – Contribuições aos croquis" (pasta 1-SITE_ACCESS), com Status "Pendente".
   A AEP revisa e muda para "Aprovado" ou "Recusado". O croqui digital lê as aprovadas (?contrib=1&setor=...) e as mostra
   sozinho; pode levar até 10 minutos depois da aprovação. Dá para corrigir as colunas de texto antes de aprovar. */
const ARQ_CONTRIB = 'AEP - Contribuições aos Croquis';
const PASTA_FOTOS = 'Contribuições – fotos';
const LIMITE_CONTRIB_DIA = 10;     // por e-mail
const COLS = ['ID', 'Recebida em', 'Status', 'Tipo', 'Croqui', 'Bloco / setor', 'Nome', 'Graduação', 'Nome atual', 'Graduação atual',
  'Proteções (costuras+top)', 'Coordenadas', 'Comentário', 'Vídeo', 'Foto', 'Enviado por', 'E-mail', 'Nº AEP', 'Observação da revisão', 'Publicada em', 'Dados técnicos (não editar)',
  'Nº no croqui', 'Parte nº',   // posição escolhida pela AEP na revisão (15/12/2026)
  'Duplicada de'];               // Atualização: a pessoa aponta outra linha igual do mesmo croqui (21/12/2026)
const C = {}; COLS.forEach((n, i) => C[n] = i);   // índice de cada coluna (base 0)
const TIPOS = { boulder: 'Boulder', via: 'Via', atualizacao: 'Atualização' };

function receberContribuicao(d, email) {
  if (!temAcesso(situacao(email).status)) return { ok: false, erro: 'nao-associado' };
  const tipo = String(d.tipo || ''), setor = String(d.setor || '').replace(/[^\w-]/g, '');
  const nomeL = limpar(d.nomeLinha).slice(0, 80), grau = limpar(d.grau).slice(0, 12), novoB = !d.bloco;
  const temFoto = !!d.foto, desenhada = d.modoFoto === 'desenhar';
  if (!TIPOS[tipo] || !setor) return { ok: false, erro: 'dados' };
  if (temFoto && desenhada && (!d.fotoLinha || !d.linha || !d.linha.d)) return { ok: false, erro: 'dados' };
  if (tipo !== 'atualizacao' && (!grau || !nomeL || !temFoto || (novoB && !d.blocoNome))) return { ok: false, erro: 'dados' };
  /* Topo (21/12/2026): número ou texto, ex.: "2" ou "2 chapas + corrente" */
  if (tipo === 'via' && !/^\d{1,2}\+\S.{0,39}$/.test(String(d.protecoes || '').trim())) return { ok: false, erro: 'dados' };
  const dupId = String(d.duplicadaId || '').slice(0, 80), dupNome = limpar(d.duplicadaNome).slice(0, 150);
  if (tipo === 'atualizacao' && (!d.linhaId || (!nomeL && !grau && !temFoto && !d.comentario && !dupId))) return { ok: false, erro: 'dados' };
  const video = /^https?:\/\/\S+$/.test(String(d.video || '')) ? String(d.video).slice(0, 300) : '';
  const coords = /^-?\d{1,2}(\.\d+)?,\s*-?\d{1,3}(\.\d+)?$/.test(String(d.coords || '').trim()) ? String(d.coords).trim() : '';
  /* limite por pessoa e por dia */
  const props = PropertiesService.getScriptProperties(), hoje = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd'), ch = 'ct:' + email;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const reg = JSON.parse(props.getProperty(ch) || '{}'), n = reg.d === hoje ? reg.n : 0;
    if (n >= LIMITE_CONTRIB_DIA) return { ok: false, erro: 'limite' };
    props.setProperty(ch, JSON.stringify({ d: hoje, n: n + 1 }));
  } finally { lock.releaseLock(); }

  const id = 'C' + Utilities.formatDate(new Date(), FUSO, 'yyMMdd-HHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
  const tec = { setor: setor, bloco: String(d.bloco || ''), linhaId: String(d.linhaId || '') };
  if (dupId) tec.duplicadaId = dupId;
  let link = '';
  if (temFoto) {
    /* foto "desenhada no site": guarda a foto limpa (vai para o croqui, com a linha por cima) e a com a linha (para revisar);
       foto "já com a linha": guarda só ela, e ela mesma vai para o croqui */
    const pasta = pastaFotos();
    const f1 = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(String(d.foto)), 'image/jpeg', id + '.jpg'));
    tec.foto = f1.getId(); tec.w = Number(d.w) || 0; tec.h = Number(d.h) || 0; link = f1.getUrl();
    if (desenhada) {
      const f2 = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(String(d.fotoLinha)), 'image/jpeg', id + '-com-linha.jpg'));
      link = f2.getUrl();
      tec.linha = { d: String(d.linha.d).replace(/[^MLCZ0-9.\s-]/gi, '').slice(0, 40000), start: (d.linha.start || []).slice(0, 2).map(Number) };
    }
  }
  const L = COLS.map(() => '');
  L[C['ID']] = id; L[C['Recebida em']] = new Date(); L[C['Status']] = 'Pendente'; L[C['Tipo']] = TIPOS[tipo];
  L[C['Croqui']] = limpar(d.setorNome || setor);
  L[C['Bloco / setor']] = limpar(d.blocoNome || d.bloco || '') + (tipo !== 'atualizacao' && novoB ? (tipo === 'via' ? ' (setor novo)' : ' (bloco novo)') : '');
  L[C['Nome']] = nomeL; L[C['Graduação']] = grau; L[C['Nome atual']] = limpar(d.nomeAtual); L[C['Graduação atual']] = limpar(d.grauAtual);
  L[C['Proteções (costuras+top)']] = tipo === 'via' ? limpar(String(d.protecoes).trim()).slice(0, 45) : '';
  if (dupId) L[C['Duplicada de']] = dupNome || dupId; L[C['Coordenadas']] = coords;
  L[C['Comentário']] = limpar(d.comentario).slice(0, 150); L[C['Vídeo']] = video;
  L[C['Enviado por']] = limpar(d.nome); L[C['E-mail']] = email; L[C['Nº AEP']] = limpar(d.aep);
  L[C['Dados técnicos (não editar)']] = JSON.stringify(tec);
  if (tipo === 'via' && /^\d{1,3}[a-z]?$/i.test(String(d.numero || '').trim())) {   // posição opcional do formulário Via
    L[C['Nº no croqui']] = String(d.numero).trim();
    if (/^[1-9]$/.test(String(d.parte || '').trim())) L[C['Parte nº']] = Number(d.parte);
  }
  const sh = planilhaContrib().getSheetByName('Contribuições');
  lock.waitLock(20000);
  try {
    sh.appendRow(L);
    if (link) sh.getRange(sh.getLastRow(), C['Foto'] + 1).setRichTextValue(SpreadsheetApp.newRichTextValue().setText('Ver foto').setLinkUrl(link).build());
  } finally { lock.releaseLock(); }
  return { ok: true, id: id };
}

/* lista das aprovadas de um setor, no formato que o croqui digital entende (5 minutos em cache) */
function contribuicoesAprovadas(setor) {
  setor = setor.replace(/[^\w-]/g, '');
  const cache = CacheService.getScriptCache(), c = cache.get('ct:' + setor);
  if (c) return JSON.parse(c);
  const sh = planilhaContrib().getSheetByName('Contribuições'), v = sh.getDataRange().getValues(), out = [];
  const chave = {}; Object.keys(TIPOS).forEach(k => chave[TIPOS[k]] = k);
  const pub = C['Publicada em'];
  for (let i = 1; i < v.length; i++) {
    const L = v[i], col = n => String(L[C[n]] == null ? '' : L[C[n]]).trim();
    if (col('Status').toLowerCase() !== 'aprovado') continue;
    let tec; try { tec = JSON.parse(L[C['Dados técnicos (não editar)']]); } catch (e) { continue; }
    if (setor && tec.setor !== setor) continue;
    const tipo = chave[col('Tipo')]; if (!tipo) continue;
    const it = { id: col('ID'), tipo: tipo, setor: tec.setor, bloco: tec.bloco, linhaId: tec.linhaId,
      blocoNome: col('Bloco / setor').replace(/\s*\((bloco|setor) novo\)\s*$/, ''), nome: col('Nome'), grau: col('Graduação'),
      protecoes: col('Proteções (costuras+top)'), coords: col('Coordenadas'),
      comentario: col('Comentário'), video: col('Vídeo'), autor: col('Enviado por').split(' ')[0], numero: col('Nº no croqui'), parte: col('Parte nº'),
      data: L[C['Recebida em']] instanceof Date ? Utilities.formatDate(L[C['Recebida em']], FUSO, 'dd/MM/yyyy') : '' };
    if (tec.foto) {
      if (!L[pub]) {   // na primeira leitura depois de aprovada: deixa a foto visível para quem tem o link
        try { DriveApp.getFileById(tec.foto).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { console.error(e); continue; }
      }
      it.foto = { url: 'https://drive.google.com/thumbnail?id=' + tec.foto + '&sz=w2000', w: tec.w, h: tec.h };
      if (tec.linha) it.linha = tec.linha;
    }
    if (!L[pub]) sh.getRange(i + 1, pub + 1).setValue(new Date());
    out.push(it);
  }
  try { cache.put('ct:' + setor, JSON.stringify(out), 300); } catch (e) {}
  return out;
}
function planilhaContrib() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('planilhaContrib'), ss = null;
  if (id) try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  if (!ss) {
    const pasta = pastaDe('contrib'), arqs = pasta.getFilesByName(ARQ_CONTRIB);
    if (arqs.hasNext()) ss = SpreadsheetApp.openById(arqs.next().getId());
    else { ss = SpreadsheetApp.create(ARQ_CONTRIB); DriveApp.getFileById(ss.getId()).moveTo(pasta); }
    props.setProperty('planilhaContrib', ss.getId());
  }
  if (!ss.getSheetByName('Contribuições')) {
    const sh = aba(ss, 'Contribuições', COLS);
    const st = sh.getRange('C2:C');
    st.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Pendente', 'Aprovado', 'Recusado'], true).build());
    const regra = (txt, cor) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(txt).setBackground(cor).setRanges([st]).build();
    sh.setConditionalFormatRules([regra('Pendente', '#fff3c4'), regra('Aprovado', '#d7efcf'), regra('Recusado', '#f6d3cf')]);
    sh.getRange('C1').setNote('Mude para "Aprovado" para publicar no croqui digital (aparece em até 10 minutos), ou "Recusado".\nAntes de aprovar, dá para corrigir Bloco / setor (só os novos), Nome, Graduação, Proteções, Coordenadas, Comentário e Vídeo.');
    sh.setColumnWidths(1, 2, 130); sh.setColumnWidth(C['Comentário'] + 1, 260); sh.hideColumns(C['Dados técnicos (não editar)'] + 1);
    const p1 = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1'); if (p1) ss.deleteSheet(p1);
  }
  /* colunas de posição (15/12/2026): criadas também na planilha que já existe */
  const shC = ss.getSheetByName('Contribuições'), cn = C['Nº no croqui'] + 1;
  if (shC.getRange(1, cn + 1).getValue() !== 'Parte nº') {
    shC.getRange(1, cn, 1, 2).setValues([['Nº no croqui', 'Parte nº']]).setFontWeight('bold');
    shC.getRange(1, cn).setNote('Opcional. Número da via no croqui (ex.: 11 ou 11a). Sozinho: a via nova entra com esse número, antes da primeira via de número maior. Vazio = no fim da lista.');
    shC.getRange(1, cn + 1).setNote('Opcional, junto com o Nº no croqui. Qual parte (1, 2, 3…) da via que tem esse número. Ex.: Sagatinha é a primeira parte de Sagat (nº 11): Nº no croqui 11, Parte nº 1. Ela entra logo antes de Sagat, como \u0022Primeira parte de Sagat\u0022.');
  }
  /* coluna "Duplicada de" (21/12/2026): criada também na planilha que já existe */
  const cd = C['Duplicada de'] + 1;
  if (shC.getRange(1, cd).getValue() !== 'Duplicada de') {
    shC.getRange(1, cd).setValue('Duplicada de').setFontWeight('bold');
    shC.getRange(1, cd).setNote('Atualização: a pessoa diz que esta linha aparece duas vezes no croqui e aponta a outra. Confira e deixe só uma no croqui (o arquivo croqui.json).');
  }
  return ss;
}
function pastaFotos() { return subpasta('contrib', PASTA_FOTOS, 'pasta:fotos'); }

function limpar(s) { s = String(s || '').slice(0, 200); return /^[=+\-@]/.test(s) ? "'" + s : s; }   // evita fórmulas
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------------- Cadenas e pegões + página AEP › Análises (14/12/2026; planilha própria por croqui 15/12/2026) ----------------
   O site manda POST { acao:'marcas', aep, itens:[{lk, id, s:'cadena'|'pegao'|'', at, croqui, nome, grau, bloco}] }
   sempre que um associado marca, troca ou desmarca uma linha no croqui digital (sem sinal, o celular guarda e manda depois).
   Planilha "AEP – Marcações" na pasta 1-SITE_ACCESS (criada sozinha): uma ABA POR CROQUI + aba "Croquis" (índice).
   Em cada aba, uma linha por associado + linha do croqui. Desmarcar APAGA a linha (Marcelo, 15/12/2026: sem histórico).
   As abas são protegidas (aviso antes de editar à mão): só o script grava. Para mostrar a alguém, compartilhe como "Leitor".
   Na primeira vez, o que estava na aba antiga "Marcações" (planilha de acessos) é copiado para cá.
   GET ?analises=1 devolve os totais para a página Análises. */
const ARQ_MARCAS = 'AEP - Marcações';
const COLS_MARCAS = ['Nº AEP', 'Linha (id)', 'Nº e nome', 'Bloco / setor', 'Grau', 'Tipo', 'Data', 'Atualizado em'];
function planilhaMarcas() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('planilhaMarcas'), ss = null;
  if (id) try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  if (!ss) {
    const pasta = pastaDe('marcas'), arqs = pasta.getFilesByName(ARQ_MARCAS);
    if (arqs.hasNext()) ss = SpreadsheetApp.openById(arqs.next().getId());
    else { ss = SpreadsheetApp.create(ARQ_MARCAS); DriveApp.getFileById(ss.getId()).moveTo(pasta); }
    props.setProperty('planilhaMarcas', ss.getId());
  }
  if (!ss.getSheetByName('Croquis')) {
    const ix = aba(ss, 'Croquis', ['Croqui', 'Aba', 'Chave no site (não mudar)']);
    ix.protect().setDescription('Índice das abas: só o script grava').setWarningOnly(true);
    const p1 = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1'); if (p1) ss.deleteSheet(p1);
  }
  if (!props.getProperty('marcasMigradas')) migrarMarcacoes(ss);
  return ss;
}
/* { chave do croqui (lk): aba } */
function indiceMarcas(ss) {
  const ix = ss.getSheetByName('Croquis'), n = ix.getLastRow(), out = {};
  if (n > 1) ix.getRange(2, 1, n - 1, 3).getValues().forEach(r => { const sh = ss.getSheetByName(String(r[1])); if (sh && r[2]) out[String(r[2])] = sh; });
  return out;
}
function abaCroqui(ss, idx, lk, nome) {
  if (idx[lk]) return idx[lk];
  let base = String(nome || lk).replace(/[\[\]*?:\/\\']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || lk, t = base, k = 2;
  while (ss.getSheetByName(t)) t = base + ' (' + (k++) + ')';
  const sh = aba(ss, t, COLS_MARCAS);
  sh.getRange('B:B').setNumberFormat('@'); sh.getRange('G:G').setNumberFormat('@'); sh.getRange('H:H').setNumberFormat('dd/MM/yyyy HH:mm');
  sh.setColumnWidth(3, 220); sh.setColumnWidth(4, 180); sh.hideColumns(2);
  sh.protect().setDescription('Marcações dos associados: só o script grava').setWarningOnly(true);
  ss.getSheetByName('Croquis').appendRow([limpar(nome || lk), t, lk]);
  return idx[lk] = sh;
}
function migrarMarcacoes(ss) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('marcasMigradas', 'sim');
  const velha = planilhaAcessos().getSheetByName('Marcações'); if (!velha || velha.getLastRow() < 2) return;
  const nomes = { 'croqui-sends-v1': 'Setor Jurássico' };
  const grupos = {};
  velha.getRange(2, 1, velha.getLastRow() - 1, 6).getValues().forEach(r => { if (r[3]) (grupos[r[1]] = grupos[r[1]] || []).push(r); });
  const idx = indiceMarcas(ss);
  Object.keys(grupos).forEach(lk => {
    const nome = nomes[lk] || String(lk).replace(/^croqui-/, '').replace(/-sends-v1$/, '');
    const sh = abaCroqui(ss, idx, lk, nome);
    const linhas = grupos[lk].map(r => [String(r[0]), String(r[2]), '', '', '', r[3], r[4] instanceof Date ? Utilities.formatDate(r[4], FUSO, 'yyyy-MM-dd') : String(r[4] || ''), r[5] || new Date()]);
    sh.getRange(sh.getLastRow() + 1, 1, linhas.length, COLS_MARCAS.length).setValues(linhas);
  });
  velha.setName('Marcações (antigo, copiado para AEP – Marcações)');
}
function receberMarcas(d) {
  let aep = String(d.aep || '').trim().toUpperCase();
  /* sem número válido no aparelho (ex.: sessão antiga ou nº do teste no PC): acha o número pelo e-mail */
  if (!numeroValido(aep)) aep = numeroPorEmail(String(d.email || '').trim().toLowerCase());
  if (!aep) return { ok: false, erro: 'nao-associado' };
  const ok = s => typeof s === 'string' && s.length > 0 && s.length <= 80 && /^[\w]/.test(s) && s.indexOf('|') < 0;
  const itens = (Array.isArray(d.itens) ? d.itens : []).slice(0, 1000).filter(x => x && ok(x.lk) && ok(String(x.id)));
  const ss = planilhaMarcas(), idx = indiceMarcas(ss), agora = new Date(), grupos = {};
  itens.forEach(x => (grupos[x.lk] = grupos[x.lk] || []).push(x));
  Object.keys(grupos).forEach(lk => {
    const sh = abaCroqui(ss, idx, lk, grupos[lk][0].croqui), n = sh.getLastRow();
    const v = n > 1 ? sh.getRange(2, 1, n - 1, 6).getValues() : [], linha = {}, apagar = [];
    v.forEach((r, i) => { if (!r[5]) apagar.push(i + 2); else linha[String(r[0]) + '|' + r[1]] = { r: i + 2, nome: r[2], bloco: r[3], grau: r[4] }; });   // linhas vazias antigas também saem
    const novas = [];
    grupos[lk].forEach(x => {
      const tipo = x.s === 'cadena' ? 'Cadena' : x.s === 'pegao' ? 'Pegão' : '';
      const data = /^\d{4}-\d{2}-\d{2}$/.test(String(x.at || '')) ? x.at : '';
      const k = aep + '|' + x.id, L = linha[k];
      const nome = limpar(x.nome) || (L && L.nome) || '', bloco = limpar(x.bloco) || (L && L.bloco) || '', grau = limpar(x.grau) || (L && L.grau) || '';
      if (L && L.r > 0) { if (tipo) sh.getRange(L.r, 3, 1, 6).setValues([[nome, bloco, grau, tipo, data, agora]]); else { apagar.push(L.r); delete linha[k]; } }   // desmarcou: a linha sai da planilha
      else if (!L && tipo) { novas.push([aep, String(x.id), nome, bloco, grau, tipo, data, agora]); linha[k] = { r: -1 }; }
    });
    if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, COLS_MARCAS.length).setValues(novas);
    /* apaga de baixo para cima, juntando linhas vizinhas num só comando */
    apagar.sort((a, b) => b - a).forEach((r, i, a) => { if (i && a[i - 1] === r + 1) return; let q = 1; while (a.indexOf(r - q) >= 0) q++; sh.deleteRows(r - q + 1, q); });
  });
  CacheService.getScriptCache().remove('an-marcas');
  return { ok: true, gravadas: itens.length, v: 2 };   // v2 = planilha por croqui (o site reenvia tudo uma vez com os nomes)
}
/* percorre todas as abas: fn(lk, nºAEP, linha, 'cadena'|'pegao', data) */
function cadaMarca(fn) {
  const ss = planilhaMarcas(), idx = indiceMarcas(ss);
  Object.keys(idx).forEach(lk => {
    const sh = idx[lk], n = sh.getLastRow(); if (n < 2) return;
    sh.getRange(2, 1, n - 1, 7).getValues().forEach(r => {
      const s = r[5] === 'Cadena' ? 'cadena' : r[5] === 'Pegão' ? 'pegao' : ''; if (!s) return;
      fn(lk, String(r[0]).toUpperCase(), String(r[1]), s, r[6] instanceof Date ? Utilities.formatDate(r[6], FUSO, 'yyyy-MM-dd') : String(r[6] || ''));
    });
  });
}
/* as marcações do próprio associado, para o app e o site mostrarem as mesmas (cada aparelho guarda as suas no celular).
   POST { acao:'minhas', aep, email } → { ok, itens:[[croqui, linha, 'cadena'|'pegao', data]] }.
   O número vem do e-mail; um número de OUTRA pessoa no aparelho é recusado. */
function minhasMarcas(d) {
  const email = String(d.email || '').trim().toLowerCase();
  let aep = numeroLido(email);
  if (!aep) {   // ainda sem número: criar um número grava na planilha, então só aqui entra na fila
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { aep = numeroPorEmail(email); } finally { lock.releaseLock(); }
  }
  if (!aep) return { ok: false, erro: 'nao-associado' };
  const dado = String(d.aep || '').trim().toUpperCase();
  if (dado && dado !== aep && numeroValido(dado)) return { ok: false, erro: 'numero' };
  const itens = [];
  cadaMarca((lk, a, id, s, data) => { if (a === aep) itens.push([lk, id, s, data]); });
  return { ok: true, aep: aep, itens: itens };
}
/* número AEP de um e-mail: aba "Números AEP"; se ainda não tem e está na planilha de associados, cria */
/* só lê: número AEP já guardado para este e-mail ('' se não tem) */
function numeroLido(email) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return '';
  const v = planilhaAcessos().getSheetByName('Números AEP').getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (String(v[i][1]).toLowerCase() === email) return String(v[i][0]).toUpperCase();
  return '';
}
function numeroPorEmail(email) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return '';
  const n = numeroLido(email); if (n) return n;
  const p = associados()[email];
  if (!p) return '';
  CacheService.getScriptCache().remove('numeros');
  return numeroAep(email, p.nome);
}
/* números que existem: aba "Números AEP" e acessos de 30 dias */
function numeroValido(aep) {
  if (!/^AEP-\d{3,}$/.test(aep)) return false;
  const cache = CacheService.getScriptCache(), c = cache.get('numeros');
  if (c && JSON.parse(c).indexOf(aep) >= 0) return true;
  const ss = planilhaAcessos(), L = [];
  ss.getSheetByName('Números AEP').getDataRange().getValues().slice(1).forEach(r => { if (r[0]) L.push(String(r[0]).toUpperCase()); });
  const t = ss.getSheetByName(ABA_30);
  if (t && t.getLastRow() > 1) t.getDataRange().getValues().slice(1).forEach(r => { if (r[K['Nº AEP']]) L.push(String(r[K['Nº AEP']]).toUpperCase()); });
  try { cache.put('numeros', JSON.stringify(L), 600); } catch (e) {}
  return L.indexOf(aep) >= 0;
}

function analises() {
  /* os números de associados ficam prontos na memória do script (lidos a cada 10 min pelo gatilho atualizarAnalises),
     então a página abre em 1 a 2 segundos, sem esperar a leitura da planilha de associados (até 1 minuto) */
  const props = PropertiesService.getScriptProperties();
  let u = props.getProperty('an-usuarios');
  u = u ? JSON.parse(u) : atualizarAnalises();
  try { garantirGatilhoAnalises(); } catch (e) { console.error(e); }
  const c = CacheService.getScriptCache().get('an-marcas');
  const m = c ? JSON.parse(c) : marcasAnalise();
  return { ok: true, atualizado: new Date().toISOString(), usuarios: u, marcas: m };
}
/* gatilho de 10 em 10 minutos: relê a planilha de associados e a aba Acessos */
function atualizarAnalises() {
  lerAssociados();
  CacheService.getScriptCache().remove('an-usuarios');
  const u = usuariosAnalise();
  try { PropertiesService.getScriptProperties().setProperty('an-usuarios', JSON.stringify(u)); } catch (e) { console.error(e); }
  return u;
}
function garantirGatilhoAnalises() {
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'atualizarAnalises'))
    ScriptApp.newTrigger('atualizarAnalises').timeBased().everyMinutes(10).create();
}
/* marcas: { croqui: [[linha, 1 cadena | 2 pegão, escalador]] }. O escalador é um número de ordem, nunca o nº AEP. */
function marcasAnalise() {
  const out = {}, quem = {};
  cadaMarca((lk, a, id, s) => { if (!(a in quem)) quem[a] = Object.keys(quem).length + 1; (out[lk] = out[lk] || []).push([id, s === 'cadena' ? 1 : 2, quem[a]]); });
  try { CacheService.getScriptCache().put('an-marcas', JSON.stringify(out), 3600); } catch (e) {}
  return out;
}
/* associados (planilha Controle de Associados) + quem se cadastrou no site (aba Acessos): cidade e idade */
function usuariosAnalise() {
  const r = resumoAssociados(), L = associados();
  let v = planilhaAcessos().getSheetByName('Acessos').getDataRange().getValues().slice(1);
  try { v = v.concat(planilhaApp().getSheetByName('Acessos').getDataRange().getValues().slice(1)).sort((a, b) => new Date(a[0]) - new Date(b[0])); } catch (e) { console.error(e); }   // cadastros do app também
  const pessoa = {};   // último cadastro de cada e-mail
  v.forEach(x => { const e = String(x[2] || '').trim().toLowerCase(); if (e && /@/.test(e)) pessoa[e] = Object.assign([], pessoa[e] || [], x.map((c, i) => c === '' && pessoa[e] ? pessoa[e][i] : c)); });   // todas as linhas; vazio não apaga o que a pessoa já tinha informado
  const FAIXAS = ['Até 17', '18 a 24', '25 a 34', '35 a 44', '45 a 54', '55 ou mais'];
  const cid = {}, ida = {}, nomes = {}; FAIXAS.concat('Não informado').forEach(f => ida[f] = [0, 0]);
  let nao = 0;
  Object.keys(pessoa).forEach(e => {
    const x = pessoa[e], p = L[e], st = p ? situacaoAssociado(p).status : 'nao-associado';
    const assoc = p && p.plano !== '30 dias' && (st === 'ok' || st === 'vencendo') ? 0 : 1;   // acesso de 30 dias conta como não associado
    if (!p) nao++;
    const lg = lugar(x[3]), c = lg ? lg.k : 'Não informado';   // mesma cidade escrita de jeitos diferentes conta uma vez só
    if (lg) (nomes[c] = nomes[c] || {})[lg.nome] = (nomes[c][lg.nome] || 0) + 1;
    (cid[c] = cid[c] || [0, 0])[assoc]++;
    const f = faixaIdade(x[4]); ida[f || 'Não informado'][assoc]++;
  });
  const rotulo = k => { const n = nomes[k]; if (!n) return k; return Object.keys(n).sort((a, b) => (/[^\x00-\x7f]/.test(b) - /[^\x00-\x7f]/.test(a)) || (n[b] - n[a]))[0]; };   // a grafia com acento, senão a mais usada
  let cidades = Object.keys(cid).map(k => [rotulo(k), cid[k][0], cid[k][1]]).sort((a, b) => (b[1] + b[2]) - (a[1] + a[2]));
  if (cidades.length > 15) { const resto = cidades.slice(15).reduce((t, c) => [t[0] + c[1], t[1] + c[2]], [0, 0]); cidades = cidades.slice(0, 15).concat([['Outras', resto[0], resto[1]]]); }
  const idades = Object.keys(ida).map(k => [k, ida[k][0], ida[k][1]]).filter(x => x[0] !== 'Não informado' || x[1] + x[2]);
  const out = { ativos: r.ativos, vencendo: r.vencendo, vencidos: r.vencidos, naoAssociados: r.naoAssociados != null ? r.naoAssociados : nao, cadastros: Object.keys(pessoa).length, cidades, idades };
  try { CacheService.getScriptCache().put('an-usuarios', JSON.stringify(out), 600); } catch (e) {}
  return out;
}
/* Cidade/País digitado no cadastro → chave única + nome bonito (Marcelo, 15/12/2026).
   "Brasília/ Brasil", "brasilia - DF", "Brasilia", "BSB" → "Brasília, Brasil". Estado (sigla ou nome) e país vazio = Brasil. */
const UF_BR = 'ac al ap am ba ce df es go ma mt ms mg pa pb pr pe pi rj rn rs ro rr sc sp se to'.split(' ');
const ESTADOS_BR = ['acre', 'alagoas', 'amapa', 'amazonas', 'bahia', 'ceara', 'distrito federal', 'espirito santo', 'goias', 'maranhao', 'mato grosso', 'mato grosso do sul',
  'minas gerais', 'para', 'paraiba', 'parana', 'pernambuco', 'piaui', 'rio de janeiro', 'rio grande do norte', 'rio grande do sul', 'rondonia', 'roraima', 'santa catarina', 'sao paulo', 'sergipe', 'tocantins'];
const APELIDOS_CIDADE = { bsb: 'brasilia', 'df': 'brasilia', 'distrito federal': 'brasilia', 'plano piloto': 'brasilia', goiania: 'goiania', 'sp': 'sao paulo', 'rj': 'rio de janeiro', 'bh': 'belo horizonte', 'alto paraiso de goias': 'alto paraiso', cocalzinho: 'cocalzinho de goias' };
function lugar(s) {
  const t = String(s || '').replace(/\s+/g, ' ').trim().replace(/-\s*([A-Za-z]{2})$/, ', $1'); if (!t) return null;   // Águas Claras-DF
  const k = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const partes = t.split(/\s*[,\/;|()–—]\s*|\s+-\s*|\s*-\s+/).map(x => x.trim()).filter(x => k(x));
  if (!partes.length) return null;
  const brasil = q => !q || UF_BR.indexOf(q) >= 0 || ESTADOS_BR.indexOf(q) >= 0 || /^(brasil|brazil|br|bra)$/.test(q);
  let cid = partes[0], kc = k(cid); kc = APELIDOS_CIDADE[kc] || kc;
  if (/^outr[oa]s?$/.test(kc)) return { k: 'outros', nome: 'Outros' };   // opção Outros do cadastro, sem cidade digitada
  const outro = partes.slice(1).find(p => !brasil(k(p)));
  const kp = outro ? k(outro) : 'brasil';
  const bonito = x => x.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\s(De|Da|Do|Das|Dos|E)(?=\s)/g, m => m.toLowerCase());
  const COM_ACENTO = { brasilia: 'Brasília', goiania: 'Goiânia', anapolis: 'Anápolis', pirenopolis: 'Pirenópolis', 'sao paulo': 'São Paulo', 'rio de janeiro': 'Rio de Janeiro', 'belo horizonte': 'Belo Horizonte',
    'alto paraiso': 'Alto Paraíso', 'cocalzinho de goias': 'Cocalzinho de Goiás', 'aguas claras': 'Águas Claras', 'aguas lindas de goias': 'Águas Lindas de Goiás', 'sao sebastiao': 'São Sebastião' };
  const nomeCid = COM_ACENTO[kc] || (APELIDOS_CIDADE[k(cid)] ? bonito(kc) : bonito(cid));
  return { k: kc + '|' + kp, nome: nomeCid + ', ' + (outro ? bonito(outro) : 'Brasil') };
}
function faixaIdade(n) {
  let d = null;
  if (n instanceof Date) d = n;
  else { const m = String(n || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])); }
  if (!d || isNaN(d)) return null;
  const a = Math.floor((Date.now() - d) / 31557600000); if (a < 5 || a > 100) return null;
  return a < 18 ? 'Até 17' : a < 25 ? '18 a 24' : a < 35 ? '25 a 34' : a < 45 ? '35 a 44' : a < 55 ? '45 a 54' : '55 ou mais';
}

/* ---------------- AEP – Acessos ao app (Marcelo, 15/12/2026) ----------------
   Só Cadastro e Entrar feitos DENTRO do app instalado (não cada abertura do app). O site manda origem:'app'.
   Planilha "AEP – Acessos ao app" na pasta 1-SITE_ACCESS (criada sozinha), aba "Acessos": as mesmas colunas da
   "AEP – Acessos ao site" + Sistema (Android/iPhone/Windows) e Aparelho (identificador aleatório). */
const ARQ_APP = 'AEP - Acesso ao app';
const COLS_APP = ['Data e hora', 'Nome', 'E-mail', 'Cidade/País', 'Data de nascimento', 'Situação da anuidade', 'Plano', 'Vencimento', 'Nº AEP', 'E-mail enviado', 'Forma', 'Sistema', 'Aparelho'];
function registrarNoApp(linha, d) {
  planilhaApp().getSheetByName('Acessos').appendRow(linha.concat([limpar(d.sistema), limpar(String(d.dispositivo || '').replace(/[^\w-]/g, '').slice(0, 64))]));
}
function planilhaApp() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('planilhaApp'), ss = null;
  if (id) try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  if (!ss) {
    const pasta = pastaDe('acesso'), arqs = pasta.getFilesByName(ARQ_APP);
    if (arqs.hasNext()) ss = SpreadsheetApp.openById(arqs.next().getId());
    else { ss = SpreadsheetApp.create(ARQ_APP); DriveApp.getFileById(ss.getId()).moveTo(pasta); }
    props.setProperty('planilhaApp', ss.getId());
  }
  if (!ss.getSheetByName('Acessos')) {
    aba(ss, 'Acessos', COLS_APP);
    const p1 = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1'); if (p1) ss.deleteSheet(p1);
  }
  return ss;
}
/* ---------------- Pastas no Drive (Marcelo, 15/12/2026) ----------------
   1-WEBSITE / 1.1 ACESSO (AEP - Acesso ao site, AEP - Acesso ao app, comprovantes do acesso de 30 dias)
             / 1.2 CONTRIBUICAO (AEP - Contribuições aos Croquis, fotos)
             / 1.3 LOG MARCAÇÕES (AEP - Marcações)
   O script guarda o ID de cada pasta e planilha: dá para renomear ou mover à vontade depois, nada se perde. */
const PASTAS = { raiz: '1-WEBSITE', acesso: '1.1 ACESSO', contrib: '1.2 CONTRIBUICAO', marcas: '1.3 LOG MARCAÇÕES' };
function porId(prop) {
  const id = PropertiesService.getScriptProperties().getProperty(prop);
  if (id) try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {}
  return null;
}
function pastaDe(chave) {
  const prop = 'pasta:' + chave, achada = porId(prop); if (achada) return achada;
  const pai = chave === 'raiz' ? null : pastaDe('raiz');
  const it = pai ? pai.getFoldersByName(PASTAS[chave]) : DriveApp.getFoldersByName(PASTAS[chave]);
  const f = it.hasNext() ? it.next() : pai ? pai.createFolder(PASTAS[chave]) : DriveApp.createFolder(PASTAS[chave]);
  PropertiesService.getScriptProperties().setProperty(prop, f.getId());
  return f;
}
function subpasta(chave, nome, prop) {
  const achada = porId(prop); if (achada) return achada;
  const pai = pastaDe(chave), it = pai.getFoldersByName(nome), f = it.hasNext() ? it.next() : pai.createFolder(nome);
  PropertiesService.getScriptProperties().setProperty(prop, f.getId());
  return f;
}
/* rode UMA vez no editor (Executar): cria 1-WEBSITE e as subpastas, move e renomeia as 4 planilhas e as pastas de fotos
   e comprovantes, e manda a pasta antiga 1-SITE_ACCESS para a lixeira se ela ficar vazia. */
function organizarPastas() {
  const props = PropertiesService.getScriptProperties();
  planilhaAcessos(); planilhaApp(); planilhaContrib(); planilhaMarcas();   // garante que as 4 existem (IDs guardados)
  [['planilhaAcessos', 'acesso', ARQUIVO], ['planilhaApp', 'acesso', ARQ_APP], ['planilhaContrib', 'contrib', ARQ_CONTRIB], ['planilhaMarcas', 'marcas', ARQ_MARCAS]].forEach(([p, chave, nome]) => {
    const f = DriveApp.getFileById(props.getProperty(p)); f.setName(nome); f.moveTo(pastaDe(chave));
    console.log(nome + ' → ' + PASTAS.raiz + ' / ' + PASTAS[chave]);
  });
  const antigas = DriveApp.getFoldersByName(PASTA_ANTIGA);
  while (antigas.hasNext()) {
    const velha = antigas.next();
    [[PASTA_FOTOS, 'contrib', 'pasta:fotos'], [PASTA_COMPROVANTES, 'acesso', 'pasta:comprovantes']].forEach(([nome, chave, prop]) => {
      const it = velha.getFoldersByName(nome);
      while (it.hasNext()) { const sub = it.next(); sub.moveTo(pastaDe(chave)); if (!porId(prop)) props.setProperty(prop, sub.getId()); console.log(nome + ' → ' + PASTAS[chave]); }
    });
    if (!velha.getFiles().hasNext() && !velha.getFolders().hasNext()) { velha.setTrashed(true); console.log(PASTA_ANTIGA + ' vazia: foi para a lixeira'); }
    else console.log(PASTA_ANTIGA + ' ainda tem arquivos: confira e apague à mão se quiser');
  }
}