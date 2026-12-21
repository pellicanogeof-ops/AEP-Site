/* ================= Gestão de Associados AEP (versão 2 · 18/12/2026) =================
   Script único (cole num projeto novo em script.google.com). Não depende dos scripts antigos.

   Cria no Google Drive:   1-WEBSITE / Associados /
     1. Associados Anual               → abas Ativos | Próximo ao Vencimento | Inativos
     2. Associados Anual CBEscalada    → abas Ativos | Próximo ao Vencimento | Inativos
     3. Associados Mensais             → abas Ativos | Próximo ao Vencimento | Inativos
     4. Não-Associados Mensais         → abas Ativos | Inativos

   Colunas de todas as abas:
     A Nome | B Email | C Data pagamento | D Vencimento (auto) | E WhatsApp | F Situação (auto) | G Aviso enviado (auto) | H Observação
     I Convênio de saúde? | J Qual convênio | K Contato de Emergência 1 | L Contato de Emergência 2   (vêm do formulário; para emergências)
   Os gestores só digitam A, B, C, E (e H se quiserem). Uma pessoa nova pode ser colada em qualquer aba:
   o script coloca na aba certa.
   Vencimento: anual = pagamento + 1 ano − 1 dia (09/12/2026 → 08/12/2027)
               mensal = pagamento + 1 mês − 1 dia (09/12/2026 → 08/01/2027)

   Respostas do formulário (planilha "Cadastro/Renovação Membros - AEP (respostas)"):
     • "Anuidade à vista ... R$120,00"      → vai para Associados Anual · Ativos
     • "Anuidade Atleta/Profissional CBEscalada" → vai para Associados Anual CBEscalada · Ativos
     • "Mensalidade ... R$15,00"             → continua na planilha mensal onde já estava (3 ou 4);
                                                se a pessoa é nova, entra em Associados Mensais · Ativos
     A pessoa é achada pelo e-mail (ou, sem e-mail, pelo nome completo) em QUALQUER uma das 4 planilhas,
     sai de onde estava e entra em Ativos com a data da resposta como data de pagamento.
     Uma resposta mais antiga que o último pagamento já registrado não muda nada (pode rodar de novo à vontade).

   Próximo ao Vencimento: anual e CBEscalada a partir de 15 dias antes do vencimento (ex.: hoje 18/12/2026, vence 01/01/2027);
   mensais a partir de 5 dias antes. Para mudar, troque diasAviso em PLANILHAS.

   E-mails: planilhas 1, 2 e 3 (revisão do login, Marcelo 21/12/2026)
     • anual e CBEscalada: 30 dias antes do vencimento (diasEmail); mensais: 5 dias antes
     • Inativo com vencimento do dia 1º do mês passado até hoje
     Cada pessoa recebe UMA vez por pagamento (data na coluna G). A planilha 4 não recebe e-mail.

   ATUALIZAR DE UMA VERSÃO ANTERIOR (projeto "Gestão Associados AEP"):
     apague todo o código antigo, cole este, Salvar, e rode: criarEstrutura → processarTodasRespostas.
     Não cria planilhas novas (ele acha as que já existem) e os gatilhos já ligados continuam valendo.

   PASSO A PASSO
     1) criarEstrutura              → cria pasta e planilhas e liga "Coletar e-mails" no formulário (pode rodar de novo, não apaga nada)
     2) importarPlanilhaAntiga      → (uma vez) copia as pessoas da planilha antiga "Associados" (abas Anual, Mensal, CBEscalada)
     3) processarTodasRespostas     → aplica todas as respostas do formulário que já existem
     4) testarAviso                 → e-mail de exemplo só para você + lista de quem receberia
     5) ligarAutomacao              → (uma vez) liga: a cada resposta nova move a pessoa; todo dia ~9h reorganiza e envia avisos
     Depois de ligar, apague os gatilhos (ícone de relógio "Acionadores") do projeto antigo que roda
     enviarAvisos / avisarVencimentosAssociados, para ninguém receber e-mail em dobro. */

const PASTA_MAE = '1-WEBSITE';
const PASTA_ASSOC = 'Associados';
const PLANILHA_RESPOSTAS = 'Cadastro/Renovação Membros - AEP (respostas)';
const PLANILHA_ANTIGA = 'Associados';
const FORM_ID = '1_QZM_pAmIJjG65MNEc_X242ZTTAExtaxP-eQS-KGlT4';   // Cadastro/Renovação Membros - AEP
const FUSO = 'America/Sao_Paulo';
const LINK_RENOVAR = 'https://docs.google.com/forms/d/e/1FAIpQLSd4h1lokAIYbH77uzdewSRfDnBc67HDL4qIfmXUzHtwbqYYGQ/viewform';

const ATIVOS = 'Ativos', PROXIMO = 'Próximo ao Vencimento', INATIVOS = 'Inativos';
const SIT = { [ATIVOS]: 'Ativo', [PROXIMO]: 'Próximo ao Vencimento', [INATIVOS]: 'Inativo' };
const CAB = ['Nome', 'Email', 'Data pagamento', 'Vencimento', 'WhatsApp', 'Situação', 'Aviso enviado', 'Observação',
             'Convênio de saúde?', 'Qual convênio', 'Contato de Emergência 1', 'Contato de Emergência 2'];
const NCOL = CAB.length;

// chave → configuração de cada planilha
const PLANILHAS = {
  anual:  { nome: 'Associados Anual',            meses: 12, abas: [ATIVOS, PROXIMO, INATIVOS], diasAviso: 15, diasEmail: 30, email: true, tipo: 'Anuidade' },
  cbe:    { nome: 'Associados Anual CBEscalada', meses: 12, abas: [ATIVOS, PROXIMO, INATIVOS], diasAviso: 15, diasEmail: 30, email: true, tipo: 'Anuidade' },
  mensal: { nome: 'Associados Mensais',          meses: 1,  abas: [ATIVOS, PROXIMO, INATIVOS], diasAviso: 5,  diasEmail: 5, email: true, tipo: 'Mensalidade' },
  naoAss: { nome: 'Não-Associados Mensais',      meses: 1,  abas: [ATIVOS, INATIVOS],          diasAviso: 0,  email: false, tipo: 'Mensalidade' }
};

/* ============================== 1) estrutura ============================== */
function criarEstrutura() {
  const pasta = pastaAssociados_();
  Object.keys(PLANILHAS).forEach(k => {
    const cfg = PLANILHAS[k];
    let ss = abrir_(k);
    if (!ss) {
      ss = SpreadsheetApp.create(cfg.nome);
      DriveApp.getFileById(ss.getId()).moveTo(pasta);
    }
    ss.setSpreadsheetLocale('pt_BR');
    ss.setSpreadsheetTimeZone(FUSO);
    cfg.abas.forEach((nome, i) => {
      const sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
      garantirColunas_(sh);
      sh.getRange(1, 1, 1, NCOL).setValues([CAB]).setFontWeight('bold').setBackground(
        nome === ATIVOS ? '#b7e1cd' : nome === PROXIMO ? '#fce8b2' : '#f4c7c3');
      sh.setFrozenRows(1);
      sh.getRange('C2:D').setNumberFormat('dd/mm/yyyy');
      sh.getRange('G2:G').setNumberFormat('dd/mm/yyyy');
      sh.getRange('E2:E').setNumberFormat('@');
      sh.getRange('D2:D').setFontColor('#5b6660');
      [240, 240, 120, 120, 140, 160, 120, 260, 130, 180, 260, 260].forEach((w, c) => sh.setColumnWidth(c + 1, w));
      ss.setActiveSheet(sh); ss.moveActiveSheet(i + 1);
    });
    ['Página1', 'Sheet1', 'Planilha1'].forEach(n => {
      const p = ss.getSheetByName(n); if (p && p.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(p);
    });
    PropertiesService.getScriptProperties().setProperty('ss_' + k, ss.getId());
    console.log(cfg.nome + ': ' + ss.getUrl());
  });
  ligarColetaEmails();
}

// liga "Coletar endereços de e-mail" no formulário (a pessoa digita o e-mail; não exige login Google)
function ligarColetaEmails() {
  const form = FormApp.openById(FORM_ID);
  try { form.setEmailCollectionType(FormApp.EmailCollectionType.RESPONDER_INPUT); }
  catch (e) { form.setCollectEmail(true); }
  console.log('Coleta de e-mails ligada em: ' + form.getTitle());
}

/* ============== 2) importar a planilha antiga "Associados" (uma vez) ============== */
function importarPlanilhaAntiga() {
  const pasta = pastaAssociados_();
  let ss = null;
  [DriveApp.getFilesByName(PLANILHA_ANTIGA)].forEach(it => {
    while (it.hasNext() && !ss) {
      const f = it.next();
      if (f.getMimeType() !== MimeType.GOOGLE_SHEETS) continue;
      const cand = SpreadsheetApp.openById(f.getId());
      if (cand.getSheetByName('Anual')) ss = cand;    // a antiga tem aba "Anual"
    }
  });
  if (!ss) throw new Error('Não achei a planilha antiga "' + PLANILHA_ANTIGA + '" com aba "Anual".');
  const mapa = { Anual: 'anual', CBEscalada: 'cbe', Mensal: 'mensal' };
  const banco = lerTudo_();
  let n = 0;
  Object.keys(mapa).forEach(aba => {
    const sh = ss.getSheetByName(aba); if (!sh || sh.getLastRow() < 2) return;
    sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues().forEach(l => {
      const [nome, email, pago, , zap, , aviso] = l;
      if (!String(nome).trim() && !String(email).trim()) return;
      if (acharPessoa_(banco, email, nome)) return;         // já importado
      banco[mapa[aba]].push(linha_(nome, email, pago, zap, aviso, 'Importado da planilha antiga (' + aba + ')'));
      n++;
    });
  });
  gravarTudo_(banco);
  console.log('Importados: ' + n + ' (quem já estava nas planilhas novas foi pulado).');
}

/* ============== 3) respostas do formulário ============== */
// gatilho: roda sozinho a cada resposta nova (ligado por ligarAutomacao)
function aoResponderFormulario(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const sh = e && e.range ? e.range.getSheet() : planilhaRespostas_().getSheets()[0];
    const linha = e && e.range ? e.range.getRow() : sh.getLastRow();
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const vals = sh.getRange(linha, 1, 1, sh.getLastColumn()).getValues()[0];
    const banco = lerTudo_();
    const r = aplicarResposta_(banco, cab, vals);
    if (r) { gravarTudo_(banco); console.log(r); }
  } finally { lock.releaseLock(); }
}

// aplica todas as respostas que já existem (seguro rodar de novo)
function processarTodasRespostas() {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const sh = planilhaRespostas_().getSheets()[0];
    if (sh.getLastRow() < 2) { console.log('Sem respostas.'); return; }
    const dados = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
    const cab = dados.shift();
    const banco = lerTudo_();
    let n = 0;
    dados.forEach(v => { const r = aplicarResposta_(banco, cab, v); if (r) { console.log(r); n++; } });
    gravarTudo_(banco);
    console.log('Respostas aplicadas: ' + n);
  } finally { lock.releaseLock(); }
}

function aplicarResposta_(banco, cab, vals) {
  const col = teste => cab.findIndex(h => teste(norm_(h)));
  const get = i => (i >= 0 ? vals[i] : '');
  const quando = vals[0];
  if (!(quando instanceof Date)) return null;
  const plano = norm_(get(col(h => h.indexOf('plano') === 0)));
  const nome = String(get(col(h => h.indexOf('nome completo') === 0)) || '').trim();
  const email = String(get(col(h => h.indexOf('e-mail') >= 0 || h.indexOf('email') >= 0)) || '').trim();
  const zap = String(get(col(h => h.indexOf('telefone') === 0 || h.indexOf('whatsapp') >= 0)) || '').trim();
  if (!nome && !email) return null;
  const extra = [
    get(col(h => h.indexOf('voce tem convenio') === 0)),
    get(col(h => h.indexOf('caso tenha respondido sim') === 0)),
    get(col(h => h.indexOf('contato de emergencia 1') === 0)),
    get(col(h => h.indexOf('contato de emergencia 2') === 0))
  ].map(x => String(x || '').trim());
  // dados de emergência: resposta mais nova (ou igual) ao último pagamento sobrescreve; mais antiga só preenche o que está vazio
  const atualizaExtra = (p, sobrescreve) => {
    let mudou = false;
    extra.forEach((x, i) => { if (x && (sobrescreve || !String(p[8 + i]).trim()) && p[8 + i] !== x) { p[8 + i] = x; mudou = true; } });
    return mudou;
  };

  let destino;
  if (plano.indexOf('cbescalada') >= 0 || plano.indexOf('atleta') >= 0) destino = 'cbe';
  else if (plano.indexOf('anuidade') >= 0 || plano.indexOf('120') >= 0) destino = 'anual';
  else if (plano.indexOf('mensal') >= 0) destino = null;      // decide abaixo
  else destino = 'semPlano';                                   // ex.: Atualização de Cadastro

  const pago = dia_(quando);
  const achado = acharPessoa_(banco, email, nome);
  if (destino === 'semPlano') {
    if (!achado) return null;
    return atualizaExtra(achado.pessoa, true) ? (nome || email) + ': dados de emergência atualizados' : null;
  }
  if (destino === null) destino = achado && (achado.chave === 'naoAss' || achado.chave === 'mensal') ? achado.chave : 'mensal';

  if (achado) {
    const p = achado.pessoa;
    if (p[2] instanceof Date && dia_(p[2]) >= pago) {               // resposta igual ou mais antiga que o último pagamento
      return atualizaExtra(p, dia_(p[2]).getTime() === pago.getTime()) ? (nome || email) + ': dados de emergência atualizados' : null;
    }
    atualizaExtra(p, true);
    banco[achado.chave].splice(banco[achado.chave].indexOf(p), 1);
    p[2] = pago;
    if (email && !String(p[1]).trim()) p[1] = email;
    if (zap && !String(p[4]).trim()) p[4] = zap;
    p[6] = '';
    p[7] = 'Formulário ' + fmt_(quando) + (achado.chave !== destino ? ' · veio de ' + PLANILHAS[achado.chave].nome : '');
    banco[destino].push(p);
    return (nome || email) + ' → ' + PLANILHAS[destino].nome + ' · Ativos';
  }
  const nova = linha_(nome, email, pago, zap, '', 'Novo pelo formulário ' + fmt_(quando));
  atualizaExtra(nova, true);
  banco[destino].push(nova);
  return (nome || email) + ' (novo) → ' + PLANILHAS[destino].nome + ' · Ativos';
}

/* ============== 4) reorganizar e avisar (todo dia) ============== */
function rotinaDiaria() {
  reorganizar();
  enviarAvisos();
}

// relê todas as abas, recalcula vencimento e situação e põe cada pessoa na aba certa
function reorganizar() {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { gravarTudo_(lerTudo_()); console.log('Planilhas reorganizadas.'); }
  finally { lock.releaseLock(); }
}

function testarAviso() {
  const eu = Session.getEffectiveUser().getEmail();
  avisoEmail_(eu, 'Teste', new Date(Date.now() + 5 * 864e5), 'Anuidade');
  console.log('Exemplo enviado para ' + eu + '. Quem vai receber:');
  const lista = avisoLista_(lerTudo_());
  lista.forEach(x => console.log('  ' + PLANILHAS[x.chave].nome + ' · ' + x.p[0] + ' · ' + x.p[1] + ' · vence ' + fmt_(x.p[3])));
  console.log('Total: ' + lista.length);
}

function enviarAvisos() {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const banco = lerTudo_();
    let n = 0;
    avisoLista_(banco).forEach(x => {
      if (MailApp.getRemainingDailyQuota() < 1) return;
      try { avisoEmail_(String(x.p[1]).trim(), x.p[0], x.p[3], PLANILHAS[x.chave].tipo); x.p[6] = dia_(new Date()); n++; }
      catch (err) { console.error(x.p[1] + ': ' + err); }
    });
    if (n) gravarTudo_(banco);
    console.log('Avisos enviados: ' + n);
  } finally { lock.releaseLock(); }
}

function avisoLista_(banco) {
  const hoje = dia_(new Date());
  const desde = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);   // dia 1º do mês passado
  const out = [];
  Object.keys(PLANILHAS).forEach(k => {
    const cfg = PLANILHAS[k]; if (!cfg.email) return;
    banco[k].forEach(p => {
      const email = String(p[1] || '').trim().toLowerCase();
      if (!(p[2] instanceof Date) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
      const venc = vencimento_(p[2], cfg.meses);
      const sit = situacao_(venc, cfg);
      const dias = Math.round((dia_(venc) - hoje) / 864e5);
      const ok = (dias >= 0 && dias <= (cfg.diasEmail || cfg.diasAviso)) || (sit === INATIVOS && venc >= desde);
      if (!ok) return;
      if (p[6] instanceof Date && dia_(p[6]) >= dia_(p[2])) return;   // já avisado neste pagamento
      p[3] = venc;
      out.push({ chave: k, p: p });
    });
  });
  return out;
}

function avisoEmail_(email, nome, venc, tipo) {
  const h = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p = t => '<p style="margin:0 0 12px;font-size:16px;line-height:1.5">' + t + '</p>';
  const v = dia_(venc), vencida = v < dia_(new Date()), data = fmt_(v);
  const palavra = tipo === 'Mensalidade' ? 'mensalidade' : 'anuidade';
  const html = '<div style="background:#f4f2ec;padding:24px 0;font-family:Arial,sans-serif;color:#18211b"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;padding:28px">' +
    '<h2 style="margin:0 0 16px;color:#22481a">AEP · Associação de Escalada do Planalto Central</h2>' +
    p('Olá, ' + h(nome || email) + ',') +
    p('Sua ' + palavra + ' AEP ' + (vencida ? 'venceu' : 'vence') + ' em <b>' + data + '</b>.') +
    p('Renove para continuar apoiando a escalada no Planalto Central.') +
    p('Em breve lançaremos novidades para os Associados como novo site AEP com Aplicativo, Croquis digitais, Minhas Análises e Colaboração de Croquis.') +
    '<p style="margin:18px 0"><a href="' + LINK_RENOVAR + '" style="background:#22481a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">Renovar a ' + palavra + '</a></p>' +
    '<p style="font-size:13px;color:#5b6660;margin-top:24px">Você recebeu este e-mail porque é associado(a) da AEP.</p></div></div>';
  MailApp.sendEmail({ to: email, subject: 'Renove sua ' + tipo + ' AEP', htmlBody: html, name: 'AEP – Associação de Escalada do Planalto Central' });
}

/* ============== 5) automação ============== */
function ligarAutomacao() {
  ScriptApp.getProjectTriggers()
    .filter(t => ['aoResponderFormulario', 'rotinaDiaria'].indexOf(t.getHandlerFunction()) >= 0)
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('aoResponderFormulario').forSpreadsheet(planilhaRespostas_().getId()).onFormSubmit().create();
  ScriptApp.newTrigger('rotinaDiaria').timeBased().everyDays(1).atHour(9).inTimezone(FUSO).create();
  console.log('Ligado: resposta nova → move a pessoa para Ativos; todo dia ~9h → reorganiza e envia avisos.');
}

function desligarAutomacao() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  console.log('Todos os gatilhos deste projeto foram removidos.');
}

/* ============================== auxiliares ============================== */
function pastaAssociados_() {
  const it = DriveApp.getFoldersByName(PASTA_MAE);
  if (!it.hasNext()) throw new Error('Não achei a pasta "' + PASTA_MAE + '" no Drive.');
  const mae = it.next();
  const sub = mae.getFoldersByName(PASTA_ASSOC);
  return sub.hasNext() ? sub.next() : mae.createFolder(PASTA_ASSOC);
}

function abrir_(k) {
  const id = PropertiesService.getScriptProperties().getProperty('ss_' + k);
  if (id) try { return SpreadsheetApp.openById(id); } catch (e) { }
  const it = pastaAssociados_().getFilesByName(PLANILHAS[k].nome);
  return it.hasNext() ? SpreadsheetApp.openById(it.next().getId()) : null;
}

function planilhaRespostas_() {
  const it = DriveApp.getFilesByName(PLANILHA_RESPOSTAS);
  if (!it.hasNext()) throw new Error('Não achei a planilha "' + PLANILHA_RESPOSTAS + '" no Drive.');
  return SpreadsheetApp.openById(it.next().getId());
}

// lê as 4 planilhas → { anual: [linhas], cbe: [...], mensal: [...], naoAss: [...] }
function lerTudo_() {
  const banco = {};
  Object.keys(PLANILHAS).forEach(k => {
    const ss = abrir_(k); if (!ss) throw new Error('Rode criarEstrutura primeiro (falta ' + PLANILHAS[k].nome + ').');
    banco[k] = [];
    ss.getSheets().forEach(sh => {
      if (String(sh.getRange('A1').getValue()).trim() !== 'Nome' || sh.getLastRow() < 2) return;
      const nc = Math.min(NCOL, sh.getMaxColumns());
      sh.getRange(2, 1, sh.getLastRow() - 1, nc).getValues().forEach(l => {
        while (l.length < NCOL) l.push('');
        if (String(l[0]).trim() || String(l[1]).trim()) banco[k].push(l);
      });
    });
  });
  return banco;
}

// grava cada pessoa na aba certa, em ordem alfabética
function gravarTudo_(banco) {
  Object.keys(PLANILHAS).forEach(k => {
    const cfg = PLANILHAS[k], ss = abrir_(k), porAba = {};
    cfg.abas.forEach(a => porAba[a] = []);
    banco[k].forEach(p => {
      const venc = p[2] instanceof Date ? vencimento_(p[2], cfg.meses) : '';
      const aba = venc ? situacao_(venc, cfg) : INATIVOS;    // sem data de pagamento → Inativos
      p[3] = venc; p[5] = SIT[aba];
      porAba[aba].push(p.slice(0, NCOL));
    });
    cfg.abas.forEach(a => {
      const sh = ss.getSheetByName(a);
      garantirColunas_(sh);
      const linhas = porAba[a].sort((x, y) => String(x[0]).localeCompare(String(y[0]), 'pt'));
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, NCOL).clearContent();
      if (linhas.length) sh.getRange(2, 1, linhas.length, NCOL).setValues(linhas);
    });
  });
}

function acharPessoa_(banco, email, nome) {
  const em = String(email || '').trim().toLowerCase(), nm = norm_(nome);
  for (const passo of ['email', 'nome']) {
    for (const k of Object.keys(banco)) {
      const p = banco[k].find(l => passo === 'email'
        ? em && String(l[1]).trim().toLowerCase() === em
        : nm && norm_(l[0]) === nm);
      if (p) return { chave: k, pessoa: p };
    }
  }
  return null;
}

function linha_(nome, email, pago, zap, aviso, obs) {
  return [String(nome || '').trim(), String(email || '').trim(), pago instanceof Date ? dia_(pago) : '', '',
          String(zap || '').trim(), '', aviso instanceof Date ? aviso : '', obs || '', '', '', '', ''];
}

function vencimento_(pago, meses) {
  const d = dia_(pago);
  return new Date(d.getFullYear(), d.getMonth() + meses, d.getDate() - 1);
}

function situacao_(venc, cfg) {
  const dias = Math.round((dia_(venc) - dia_(new Date())) / 864e5);
  if (dias < 0) return INATIVOS;
  if (cfg.abas.indexOf(PROXIMO) >= 0 && dias <= cfg.diasAviso) return PROXIMO;
  return ATIVOS;
}

function garantirColunas_(sh) {
  if (sh.getMaxColumns() < NCOL) sh.insertColumnsAfter(sh.getMaxColumns(), NCOL - sh.getMaxColumns());
  if (String(sh.getRange(1, NCOL).getValue()).trim() !== CAB[NCOL - 1])
    sh.getRange(1, 1, 1, NCOL).setValues([CAB]).setFontWeight('bold');
}

function dia_(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function fmt_(d) { return Utilities.formatDate(new Date(d), FUSO, 'dd/MM/yyyy'); }
function norm_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
