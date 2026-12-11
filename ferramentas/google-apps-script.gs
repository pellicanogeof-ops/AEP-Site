/**
 * AEP – "Entrar" do site (versão online). Roda na conta aepescalada@gmail.com.
 * Passo a passo para instalar: ferramentas/LEIA-ME.md (seção "Entrar online").
 *
 * O site envia (POST, texto JSON): { nome, email, cidade, nascimento: 'dd/mm/aaaa', silencioso }
 * O script:
 *   1. confere o e-mail na planilha "Controle de Associados" (abas Anual e Mensal);
 *   2. decide a situação: em dia (vence em mais de 30 dias, ou Mensal ATIVO) / vencendo (0 a 30 dias) / vencida / não associado;
 *   3. envia o e-mail de aepescalada@gmail.com: em dia → número AEP; vencendo ou vencida → link para renovar;
 *   4. grava o que a pessoa preencheu na planilha "AEP – Acessos ao site", na pasta 1-SITE_ACCESS do Drive;
 *   5. devolve a situação ao site (só associado em dia abre os croquis digitais; os demais baixam os PDFs).
 * silencioso = true: o site só está conferindo uma sessão já aberta (sem e-mail e sem nova linha na planilha).
 */
const PLANILHA_ASSOCIADOS = '1JL9HHG6QtGEpCQbom9zNy9Qs4WiFTyiC';  // Controle de Associados
const PASTA = '1-SITE_ACCESS';
const ARQUIVO = 'AEP – Acessos ao site';
const LINK_RENOVAR = 'https://docs.google.com/forms/d/e/1FAIpQLSd4h1lokAIYbH77uzdewSRfDnBc67HDL4qIfmXUzHtwbqYYGQ/viewform';
const SITE_URL = '';               // endereço do site quando estiver no ar (ex.: https://usuario.github.io/aep/)
const DIAS_AVISO = 30;             // "vencendo" = faltam até 30 dias
const LIMITE_EMAILS_POR_DIA = 80;  // a conta Gmail gratuita envia até 100 por dia
const PRIMEIRO_NUMERO = 124;       // AEP-0123 é o usuário de demonstração do site
const FUSO = 'America/Sao_Paulo';

function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const d = JSON.parse((e.postData && e.postData.contents) || '{}');
    const email = String(d.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ status: 'erro', erro: 'email' });
    const nome = String(d.nome || '').trim().slice(0, 120);
    const r = situacao(email);
    const out = { status: r.status, plano: r.plano || '', venc: r.venc || '', dias: r.dias };
    if (r.status === 'ok') out.aep = numeroAep(email, r.nome || nome);
    if (d.silencioso) return json(out);

    let enviado = 'não';
    if (r.status !== 'nao-associado' && podeEnviar(email, r.status)) {
      enviarEmail(email, nome || r.nome, r, out.aep);
      enviado = 'sim';
    }
    out.email = enviado === 'sim';
    planilhaAcessos().getSheetByName('Acessos').appendRow([
      new Date(), limpar(nome), email, limpar(d.cidade), limpar(d.nascimento),
      { ok: 'Em dia', vencendo: 'Vencendo', vencido: 'Vencida', 'sem-data': 'Sem data', 'nao-associado': 'Não associado' }[r.status] || r.status,
      r.plano || '', r.venc ? r.venc.split('-').reverse().join('/') : '', out.aep || '', enviado]);
    return json(out);
  } catch (err) {
    console.error(err);
    return json({ status: 'erro', erro: String(err) });
  } finally { lock.releaseLock(); }
}
/* abrir a URL no navegador mostra se o script está no ar */
function doGet() { return ContentService.createTextOutput('AEP: Entrar online está funcionando.'); }

/* ---------------- situação do associado ---------------- */
function situacao(email) {
  const p = associados()[email];
  if (!p) return { status: 'nao-associado' };
  if (p.plano === 'mensal') return p.ativo ? { status: 'ok', plano: 'mensal', nome: p.nome } : { status: 'vencido', plano: 'mensal', nome: p.nome };
  if (!p.venc) return { status: 'sem-data', plano: 'anual', nome: p.nome };
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const [y, m, dd] = p.venc.split('-').map(Number);
  const dias = Math.round((new Date(y, m - 1, dd) - hoje) / 864e5);
  const status = dias < 0 ? 'vencido' : dias <= DIAS_AVISO ? 'vencendo' : 'ok';
  return { status, plano: 'anual', venc: p.venc, dias, nome: p.nome };
}
/* lê a planilha (é um .xlsx no Drive: baixa e lê as abas Anual e Mensal). Guarda 10 minutos em cache. */
function associados() {
  const cache = CacheService.getScriptCache(), c = cache.get('assoc');
  if (c) return JSON.parse(c);
  const url = 'https://docs.google.com/spreadsheets/d/' + PLANILHA_ASSOCIADOS + '/export?format=xlsx';
  const blob = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob();
  blob.setContentType('application/zip');
  const files = {}; Utilities.unzip(blob).forEach(f => files[f.getName()] = f);
  const xml = n => XmlService.parse(files[n].getDataAsString('UTF-8')).getRootElement();
  const ns = XmlService.getNamespace('http://schemas.openxmlformats.org/spreadsheetml/2006/main');
  const nsr = XmlService.getNamespace('http://schemas.openxmlformats.org/officeDocument/2006/relationships');
  const textOf = el => { const t = el.getChild('t', ns); return t ? t.getText() : el.getChildren('r', ns).map(r => r.getChild('t', ns).getText()).join(''); };
  const S = files['xl/sharedStrings.xml'] ? xml('xl/sharedStrings.xml').getChildren('si', ns).map(textOf) : [];
  const rels = {}; xml('xl/_rels/workbook.xml.rels').getChildren().forEach(r => rels[r.getAttribute('Id').getValue()] = r.getAttribute('Target').getValue().replace(/^\/?xl\//, ''));
  const abas = xml('xl/workbook.xml').getChild('sheets', ns).getChildren('sheet', ns);
  function lerAba(nome) {
    const sh = abas.find(s => s.getAttribute('name').getValue().toLowerCase().indexOf(nome.toLowerCase()) >= 0); if (!sh) return [];
    const alvo = rels[sh.getAttribute('id', nsr).getValue()];
    return xml('xl/' + alvo).getChild('sheetData', ns).getChildren('row', ns).filter(r => Number(r.getAttribute('r').getValue()) >= 2).map(r => {
      const a = [];
      r.getChildren('c', ns).forEach(c => {
        const col = c.getAttribute('r').getValue().replace(/\d/g, ''); let i = 0; for (const ch of col) i = i * 26 + ch.charCodeAt(0) - 64; i--;
        const t = c.getAttribute('t') && c.getAttribute('t').getValue(), v = c.getChild('v', ns);
        a[i] = String(t === 's' ? S[Number(v.getText())] : t === 'inlineStr' ? textOf(c.getChild('is', ns)) : v ? v.getText() : '').trim();
      });
      return a;
    });
  }
  const data = v => {
    v = String(v || '').trim(); let m;
    if (/^\d+(\.\d+)?$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 864e5); return d.toISOString().slice(0, 10); }
    if ((m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return '';
  };
  const hoje = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd'), L = {};
  const por = (email, p) => { if (!email) return; const o = L[email]; if (!o || (ativo(p) && !ativo(o))) L[email] = p; };
  const ativo = p => p.plano === 'mensal' ? p.ativo : !!p.venc && p.venc >= hoje;
  lerAba('Anual').forEach(a => { if (a[1]) por(String(a[2] || '').toLowerCase(), { nome: a[1], plano: 'anual', venc: data(a[0]) }); });
  lerAba('Mensal').forEach(a => { if (a[0]) por(String(a[1] || '').toLowerCase(), { nome: a[0], plano: 'mensal', ativo: /^ativo$/i.test(a[10] || '') }); });
  try { cache.put('assoc', JSON.stringify(L), 600); } catch (e) {}
  return L;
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
    const pastas = DriveApp.getFoldersByName(PASTA);
    const pasta = pastas.hasNext() ? pastas.next() : DriveApp.createFolder(PASTA);
    const arqs = pasta.getFilesByName(ARQUIVO);
    if (arqs.hasNext()) ss = SpreadsheetApp.openById(arqs.next().getId());
    else { ss = SpreadsheetApp.create(ARQUIVO); DriveApp.getFileById(ss.getId()).moveTo(pasta); }
    props.setProperty('planilhaAcessos', ss.getId());
  }
  aba(ss, 'Acessos', ['Data e hora', 'Nome', 'E-mail', 'Cidade/País', 'Data de nascimento', 'Situação da anuidade', 'Plano', 'Vencimento', 'Nº AEP', 'E-mail enviado']);
  aba(ss, 'Números AEP', ['Nº AEP', 'E-mail', 'Nome', 'Criado em']);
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
  if (r.status === 'ok') {
    assunto = 'Seu número AEP: ' + aep;
    corpo = p('Sua anuidade está <b>em dia</b>' + (r.venc ? ' (válida até ' + fmt(r.venc) + ')' : ' (plano mensal ativo)') + '.') +
      '<div style="font-size:28px;font-weight:bold;color:#22481a;margin:10px 0 16px;letter-spacing:1px">' + esc(aep) + '</div>' +
      p('Com o seu número AEP você abre os <b>croquis digitais</b> de todos os picos, marca cadenas e pegões e acompanha suas análises. Os croquis originais em PDF também estão liberados.') +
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

/* rode esta função UMA vez no editor (botão Executar) para autorizar o script e criar a pasta e a planilha */
function instalar() {
  const ss = planilhaAcessos();
  const n = Object.keys(associados()).length;
  console.log('Planilha de acessos: ' + ss.getUrl() + ' · associados lidos: ' + n + ' · e-mails restantes hoje: ' + MailApp.getRemainingDailyQuota());
}

function limpar(s) { s = String(s || '').slice(0, 200); return /^[=+\-@]/.test(s) ? "'" + s : s; }   // evita fórmulas
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
