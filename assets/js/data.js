/* Dados do site: picos, setores com croqui e números de exemplo.
   Para adicionar um croqui novo: crie a pasta croquis/<id>/ (live.html, croqui.json, img/), copie o PDF original para croquis/pdf/
   e acrescente um item em AEP_DATA.sectors. */
window.AEP_DATA = {
  grades: [
    {k:0, lo:0,  hi:2,  c:'#f2c518', fg:'#1b1b00', l:'V0–V2 · até 6+',  nome:'Amarelo'},
    {k:1, lo:3,  hi:5,  c:'#2f9e4f', fg:'#fff',    l:'V3–V5 · 7a–7c',  nome:'Verde'},
    {k:2, lo:6,  hi:8,  c:'#2477c9', fg:'#fff',    l:'V6–V8 · 8a–8c',  nome:'Azul'},
    {k:3, lo:9,  hi:11, c:'#d62828', fg:'#fff',    l:'V9–V11 · 9a–9c', nome:'Vermelho'},
    {k:4, lo:12, hi:99, c:'#111111', fg:'#fff',    l:'V12+ · 10a+',   nome:'Preto'}
  ],
  picos: [
    { id:'pep', sigla:'PEP', nome:'Parque Estadual dos Pireneus', local:'Cocalzinho de Goiás / Pirenópolis (GO)',
      distancia:'≈ 150 km de Brasília', estilo:'Boulder e esportiva',
      resumo:'Quartzito de altitude no maior conjunto de blocos da região. Os setores de Cocalcinhas reúnem centenas de linhas de boulder.',
      mapa:{lat:-15.7969, lon:-48.8303, zoom:12, aprox:true},
      acesso:[
        'Saindo de Brasília pela BR-070/BR-414 em direção a Cocalzinho de Goiás.',
        'Siga as placas do Parque Estadual dos Pireneus; o acesso final é em estrada de terra.',
        'Respeite as regras do parque: é proibido acampar fora das áreas autorizadas e entrar com animais domésticos.'
      ],
      pdfs:[['Croqui Cocalcinhas 2023','pep-cocalcinhas-2023.pdf'],['Croqui Cocalcinhas 2023 (versão para abrir)','pep-cocalcinhas-2023-abrir.pdf'],['Croqui Setor Jurássico (2016)','pep-cocalcinhas-setor-jurassico-2016.pdf'],['Croqui Jurassic v2','pep-jurassic-v2.pdf'],['Croqui Rockocal','pep-rockocal.pdf'],['Mini Guia Três Picos','pep-tres-picos-mini-guia.pdf']],
      placeholder:true,
      /* Regras da PEP (texto do Marcelo, 12/12/2026), valem para Boulders e Três Picos; **texto** sai em negrito */
      regrasTitulo:'Regras da PEP',
      regras:[
        'Horário de funcionamento ao público de 8h às 17h.',
        'Proibida a entrada de animais domésticos e bebidas alcoólicas.',
        'Proibido pernoite na PEP e o uso de caixas de som nos setores.',
        'Acesso à PEP em horário especial somente para escaladores com **código** de acesso, nos horários de 17h às 00h e de 5h às 8h.',
        'É necessário ir à sede da PEP para entrevista e obtenção do código. Para agendamento, tratar diretamente com a PEP pelo contato: +55 62 99163-9288.'
      ],
      /* o PEP tem duas páginas no menu: Boulders (Cocalcinhas) e Três Picos (esportiva) */
      subs:[
        { id:'boulders', nome:'Boulders', estilo:'Boulder',
          resumo:'A formação rochosa do Parque Estadual dos Pirineus (ou Cocal) é composta por quartzitos com cristais de cianita de tons azulados, trazendo imensa beleza ao pico. Até agora estão registradas {linhas} linhas, retiradas de {croquis} croquis digitais. Atualizações ao croqui podem ser realizadas pela comunidade, ao enviarem novas linhas, fotos e correções.',
          /* 10 setores novos do croqui do Cocal Rock Rodeio 2026 (Marcelo, 14/12/2026) */
          setores:['jurassico','casacobra','saci','cine','ecovila','enforcados','vizinhodacobra','salaodeguerra','expedicao','moco','valeencantado','gol','fyaburn','pista','bosque','altatensao','caminhodoleite','bocadefumo','aerolitos','mesa','carrapatos','cidadecenografica','valedasmutucas','valedolobo','atlantida'],
          /* mapa dos setores (Marcelo, 14/12/2026): coordenadas em sectors[].mapa; zonas = chips do mapa,
             as coordenadas são do estacionamento de cada setor; de leste para oeste a partir da Guarita Leste (zonas 1 a 6 do croqui do Rock Rodeio 2026) */
          zonas:[
            /* 17/12/2026: setores novos (planilhas + KML de estacionamentos do Marcelo) entram na zona mais perto; Carrapatos ganhou zona própria */
            { nome:'Jurássico e Alta Tensão', setores:['altatensao','caminhodoleite','jurassico'] },
            { nome:'Enforcados e Aerolitos', setores:['bocadefumo','enforcados','aerolitos'] },
            { nome:'Ecovila, Saci e Pista', setores:['ecovila','fyaburn','mesa','saci','pista'] },
            { nome:'Carrapatos',            setores:['carrapatos','cidadecenografica'] },
            { nome:'Cine e Mocó',           setores:['cine','moco'] },
            { nome:'Gol e Vale Encantado',  setores:['gol','valeencantado'] },
            { nome:'Bosque',                setores:['valedasmutucas','bosque'] },
            { nome:'Casa da Cobra',         setores:['salaodeguerra','vizinhodacobra','casacobra'] } ],
          /* Localização: Guarita Leste do PEP (Marcelo, 12/12/2026) */
          mapa:{lat:-15.8001009, lon:-48.8137401, zoom:15, nome:'Guarita Leste do Parque Estadual dos Pireneus', link:'https://maps.app.goo.gl/ANzJfgdFhAEbdFzq5'},
          pdfs:[['Croqui Cocalcinhas 2023','pep-cocalcinhas-2023.pdf'],['Croqui Cocalcinhas 2023 (versão para abrir)','pep-cocalcinhas-2023-abrir.pdf'],['Croqui Setor Jurássico (2016)','pep-cocalcinhas-setor-jurassico-2016.pdf'],['Croqui Jurassic v2','pep-jurassic-v2.pdf'],['Croqui Rockocal','pep-rockocal.pdf'],['Croqui Cocal Rock Rodeio 2026','pep-rock-rodeio-2026.pdf']] },
        { id:'trespicos', nome:'Três Picos', estilo:'Escalada esportiva', distancia:'≈ 125 km de Brasília',
          resumo:'Vias esportivas nos Três Picos, no Teto do estacionamento e na clássica Rolling Stones.',
          setores:['trespicos'],
          /* Localização: Pico dos Pireneus (Marcelo, 12/12/2026) */
          mapa:{lat:-15.7922484, lon:-48.8352102, zoom:15, nome:'Pico dos Pireneus', link:'https://maps.app.goo.gl/qbgdd59uLmL8YTWy6'}, placeholder:false,
          acesso:[
            'Os Três Picos ficam dentro do Parque Estadual da Serra dos Pireneus, na divisa entre Cocalzinho de Goiás e Pirenópolis. Coordenadas aproximadas: 15° 47′ S, 48° 50′ O.',
            'Distâncias aproximadas: Cocalzinho de Goiás 6 km, Pirenópolis 20 km, Brasília 125 km, Goiânia 160 km. O estacionamento fica perto da casa abandonada e da capela.',
            'Setor Estacionamento: pare o carro e escale as duas vias do Teto ou a clássica Rolling Stones.',
            'Setor Três Picos: do estacionamento, cerca de 15 minutos de caminhada. A trilha começa à esquerda do Teto; o primeiro trecho é uma descida. Quando ficar plana, o Paredão aparece à esquerda; continue contornando a pedra pela esquerda.'
          ],
          emergencia:['Hospital Estadual Ernestina Lopes Jaime: Rua Pireneus s/nº, Centro, Pirenópolis (GO), (62) 3331-3635.'],
          pdfs:[['Mini Guia Três Picos','pep-tres-picos-mini-guia.pdf']] }
      ] },
    { id:'macaco', sigla:'Macaco', nome:'Morro do Macaco', local:'Entre Cocalzinho de Goiás e Pirenópolis (GO)',
      distancia:'≈ 130 km de Brasília', estilo:'Escalada esportiva',
      resumo:'Três diferentes setores de escalada esportiva em Quartzito e Xisto com centenas de vias para serem apreciadas.',
      /* Localização e boas práticas extras (Marcelo, 12/12/2026) */
      mapa:{lat:-15.7786345, lon:-48.935639, zoom:15, nome:'Acampamento do Morro do Macaco', link:'https://maps.app.goo.gl/EEKmaTibVcAXPWyD8'},
      praticas:['Trilha de acesso de ~1,7 km.','Utilize roupas e sapatos adequados.','Mantenha-se hidratado.','Respeite os moradores da propriedade.','Compre produtos produzidos localmente.'],
      acesso:[
        'Acesso pela BR-070 sentido Cocalzinho de Goiás.',
        'Texto de acesso detalhado (estacionamento, trilha, tempo de caminhada) a ser enviado pela diretoria.'
      ],
      pdfs:[['Croqui Morro do Macaco','macaco.pdf']],
      placeholder:true },
    { id:'cidadedepedra', sigla:'Cidade de Pedra', nome:'Cidade de Pedra', local:'A noroeste de Cocalzinho de Goiás (GO)',
      distancia:'≈ 18 km de Cocalzinho (≈ 50 min)', estilo:'Escalada esportiva',
      resumo:'Pedra do Elefante e Sentinela da Pedra: 16 vias esportivas em 2 setores, do 5 ao 8a.',
      /* Localização e boas práticas (Marcelo, 14/12/2026); croqui do Mini Croqui Cidade de Pedra (ago/2018) */
      mapa:{lat:-15.7266912, lon:-48.8923664, zoom:14, nome:'Cidade de Pedra', link:'https://maps.app.goo.gl/AFdhPLEuisTrJ8wE7'},
      praticas:['Usar veículo 4x4.','Muito marimbondo.','Mosquitos suicidas.','Não perder a chave do carro.'],
      acesso:[
        'De Cocalzinho de Goiás, são cerca de 18 km e uns 50 minutos de carro até o fim da estrada principal (ponto Z do croqui).',
        'Do ponto Z, siga a estrada de terra até o estacionamento (Y). O trecho final pede veículo 4x4.',
        'Do estacionamento, siga a trilha até a Pedra do Elefante e a Sentinela da Pedra. Coordenadas das vias: -15.712612, -48.891723 (cerca de 1,6 km ao norte do ponto "Cidade de Pedra" do Google Maps).'
      ],
      pdfs:[['Mini Croqui Cidade de Pedra (2018)','cidade-de-pedra.pdf']] },
    { id:'belquior', sigla:'Belchior', nome:'Belchior', rotulo:'Belchior', local:'Água Fria de Goiás (GO)',
      distancia:'≈ 125 km de Brasília (1h40)', estilo:'Escalada esportiva em calcário',
      resumo:'Região com a presença de salões e cavernas de calcário com mais de 200 vias esportivas em 12 setores na Fazenda Belchior.',
      /* Localização e regras (Marcelo, 12/12/2026) */
      mapa:{lat:-15.1300377, lon:-47.7586275, zoom:15, nome:'Falésia Belchior', link:'https://maps.app.goo.gl/QxQCRV4WP84Qen9N9'},
      regrasTitulo:'Regras',
      regras:[
        'Cadeado de acesso da fazenda Belchior, senha: **\*6546**.',
        'Mantenha a porteira sempre fechada e trancada.',
        'Wi-Fi Belchior: rede **HughesNet_30**, senha **HNF70CC2**.'
      ],
      acesso:[
        'Saindo de Brasília pela BR-020: cerca de 8 km depois da entrada de Planaltina (DF), pegue a rampa à direita para a DF-345, sentido São Gabriel (GO) e Alto Paraíso.',
        'Cerca de 6 km depois de São Gabriel, vire à esquerda no trevo em direção a Água Fria de Goiás, pela GO-230.',
        'Vire à direita em direção à fábrica de cimento. Depois da fábrica, siga mais 6 km: há uma entrada de terra escondida à direita, que leva ao estacionamento.'
      ],
      /* contatos de emergência perto do pico, na aba Emergência (Marcelo, 14/12/2026: saiu do Como chegar) */
      emergencia:[
        'Bombeiros: (61) 3901-3448 ou 193.',
        'Centro de Saúde de Água Fria: (62) 3464-1342 (soro antiofídico).'
      ],
      pdfs:[['Guia de Escalada do Belchior','belchior-guia.pdf']] },
    { id:'vico', sigla:'Vico', nome:'Vico', local:'Unaí (MG)',
      distancia:'≈ 170 km de Brasília', estilo:'Escalada esportiva em calcário',
      resumo:'Falésia de calcário em Unaí, com 89 vias esportivas em 12 setores, da Carrancas ao Agreste.',
      /* Localização (Marcelo, 12/12/2026) */
      mapa:{lat:-16.1820013, lon:-46.8154409, zoom:15, nome:'Falésia de Unaí', link:'https://maps.app.goo.gl/S68GeLYNmBMbdrKs5'},
      acesso:[
        'De Brasília, pegue a saída sudoeste pela BR-251 até Unaí (MG).',
        'Em Unaí, no primeiro balão vire à esquerda e siga para o Centro pela Rua Herculano Oliveira até a Av. Governador Valadares. Passe a ponte e, no primeiro balão, pegue à direita.',
        'Siga em frente, passando outro balão, em direção à MG-628. Siga nela por 17 km e vire à esquerda numa estrada de terra.',
        'Siga a estrada de terra principal por 7 km até avistar o afloramento. Pare na estrada sem atrapalhar o fluxo de carros.',
        'No Google Maps também dá para usar a localização "Falésia de Unaí". Propriedade privada: respeite o Sr. Vico e a Dona Maria.'
      ],
      pdfs:[['Guia de Escalada Vico (1ª edição)','vico-guia.pdf']] },
    { id:'pousoalto', sigla:'Serra do Pouso Alto', nome:'Serra do Pouso Alto', local:'Alto Paraíso de Goiás, Chapada dos Veadeiros (GO)',
      distancia:'≈ 250 km de Brasília', estilo:'Boulder em quartzito',
      resumo:'Boulder no ponto mais alto do Centro-Oeste (1.676 m), dentro do Parque Nacional: 194 linhas em 6 setores.',
      mapa:{lat:-14.04, lon:-47.45, zoom:12, aprox:true},
      acesso:[
        'Saindo de Alto Paraíso, a partir do Trevo do Arco de Pedra, siga pela GO-118 sentido Cavalcante por 13,3 km até a base de observação do ICMBio.',
        'A entrada fica à esquerda, numa porteira antiga logo após o km 176. Da porteira ao estacionamento são 400 m. Nunca estacione na rodovia.',
        'Preencha o Termo de Conhecimento de Riscos com o brigadista de plantão.',
        'Volte uns 200 m pela estrada até o início da trilha principal, bem marcada, que passa por todos os setores. O Primeiro Setor fica a 700 m.',
        'Dentro do Parque Nacional: proibido fogueira, acampar e animais domésticos.'
      ],
      emergencia:['O Parque Nacional não tem serviço de resgate.'],
      pdfs:[['Guia de Escalada Serra do Pouso Alto (2022)','pouso-alto-guia.pdf']] },
    { id:'baleia', sigla:'Morro da Baleia', nome:'Morro da Baleia', local:'Mulungu, entre Alto Paraíso e São Jorge (GO)',
      distancia:'≈ 240 km de Brasília', estilo:'Escalada esportiva em quartzito',
      resumo:'Falésia de quartzito no Mulungu, com 33 vias esportivas em 5 setores, do Mezanino à Baixada.',
      mapa:{lat:-14.10, lon:-47.62, zoom:12, aprox:true},
      acesso:[
        'De Alto Paraíso de Goiás, pegue a estrada para São Jorge. No km 12, vire à direita na estrada da cachoeira Bonna Espero.',
        'Depois da entrada da cachoeira, na bifurcação, siga pela esquerda, sentido Pousada Recanto da Baleia. Após 500 m, em frente à trilha do mirante, vire à direita.',
        'Deixe a cancela de arame como estava. No fim da estrada, passe o portão do Mulungu e feche-o; pegue a estrada à esquerda e, após 200 m, a primeira à direita. Mais 70 m e você chega à casa-base.',
        'Estacione ocupando só uma vaga. A trilha começa 700 m depois da casa-base, à esquerda, entre duas peças de eucalipto: 900 m e 200 m de desnível até as vias.',
        'Capacete indispensável.'
      ],
      emergencia:['Bombeiros GO: 193.','SAMU: 192.'],
      pdfs:[['Guia de Escalada Morro da Baleia','baleia-guia.pdf']] },
    { id:'fercal', sigla:'Fercal', nome:'Fercal', local:'Fercal (DF)',
      distancia:'≈ 50 km do centro de Brasília', estilo:'Escalada esportiva em calcário',
      resumo:'Três complexos de calcário dentro do DF, com cerca de 60 vias esportivas, mistas e em móvel.',
      mapa:{lat:-15.51003, lon:-47.959975, zoom:13},
      acesso:[
        'BR-020 sentido norte até o Posto Colorado, depois DF-150 até a Fercal. Após uns 14 km, vire à esquerda (oeste) na DF-205 e siga cerca de 18 km; depois à direita na VC-201 por uns 1,5 km.',
        'Estacione na casa do Sr. Valdemar (proprietário), poucos metros antes da porteira 1, à esquerda: R$ 5,00 por pessoa, conforme o acordo com ele.',
        'A porteira 1 (coordenadas -15.51003, -47.959975) dá acesso ao Primeiro e Segundo Complexo e aos Quadrinhos; a porteira 2, ao Terceiro Complexo.',
        'Área rural e afastada: não deixe objetos à vista no carro. Carro comum basta.'
      ],
      pdfs:[['Guia de Escalada Esportiva da Fercal (2019)','fercal-guia.pdf']] }
  ],
  /* menu Picos agrupado por região (ids das áreas: pico, ou pico-sub para o PEP) */
  regioes: [
    { nome:'Cocalzinho',            areas:['pep-boulders','pep-trespicos','macaco','cidadedepedra'] },
    { nome:'Chapada dos Veadeiros', areas:['belquior','baleia','pousoalto'] },
    { nome:'Brasília',              areas:['fercal'] },
    { nome:'Unaí',                  areas:['vico'] }
  ],
  /* Números de associado válidos (lista da secretaria). Vazia = aceita qualquer número no formato AEP-0000.
     Na versão online esta lista deve ficar no servidor, não no site. */
  associados: ['AEP-0123'],
  /* URL do Google Apps Script que grava o registro na planilha e envia o e-mail (ver ferramentas/LEIA-ME.md) */
  config: { registroUrl: '',
    /* URL do Google Apps Script do Entrar (conta aepescalada@gmail.com): confere a anuidade, envia o e-mail e grava em 1-SITE_ACCESS.
       Vazia: no PC o serve.ps1 faz a conferência. Ver ferramentas/LEIA-ME.md */
    acessoUrl: 'https://script.google.com/macros/s/AKfycbze9kle9_-bjApCXIjz6RQcTI19pnFflw2QNjkS19JOujGTfEUPXH9io32eYbudjz6lbQ/exec',
    /* feed JSON do Behold (Instagram @aepescalada). O site usa direto só se o Apps Script ainda não devolver as notícias */
    noticiasFeed: 'https://feeds.behold.so/MjMijvcL7w72D2CgURhK',
    /* Pix do acesso de 30 dias (página Taxas). chave = chave Pix da AEP (CNPJ, e-mail, telefone +55... ou aleatória);
       nome (até 25 letras) e cidade (até 15) do recebedor, como no banco. Chave vazia: a página mostra "chave em breve". */
    pix: { chave: '', nome: 'AEP ESCALADA', cidade: 'BRASILIA', valor: 60 } },
  /* setores com croqui digital pronto (pasta croquis/<id>/) */
  sectors: [
    { id:'jurassico', pico:'pep',    nome:'Setor Jurássico',            area:'', lk:'croqui-sends-v1',           thumb:'img/b01-p26.jpg', pdf:'pep-jurassic-v2.pdf', mapa:{lat:-15.807896, lon:-48.815828} },
    { id:'casacobra', pico:'pep',    nome:'Casa de Cobra / Florestinha', area:'', lk:'croqui-casacobra-sends-v1', thumb:'img/b01-p10-0.jpg', pdf:'pep-cocalcinhas-2023.pdf', mapa:{lat:-15.8044593, lon:-48.8752203} },
    { id:'saci',      pico:'pep',    nome:'Saci',                       area:'', lk:'croqui-saci-sends-v1',      thumb:'img/b01-p5-0.jpg', pdf:'pep-cocalcinhas-2023.pdf', mapa:{lat:-15.803212, lon:-48.837597} },
    { id:'cine',      pico:'pep',    nome:'Setor Cinematográfico',      area:'', lk:'croqui-cine-sends-v1',      thumb:'img/b01-p18.jpg', pdf:'pep-cocalcinhas-2023.pdf', mapa:{lat:-15.808757, lon:-48.853253} },
    { id:'ecovila',   pico:'pep',    nome:'Setor Ecovila',              area:'', lk:'croqui-ecovila-sends-v1',   thumb:'img/b05-p29-1.jpg', pdf:'pep-cocalcinhas-2023.pdf', mapa:{lat:-15.802886, lon:-48.836364} },
    { id:'enforcados',     pico:'pep', nome:'Enforcados',          area:'', lk:'croqui-enforcados-sends-v1',     thumb:'img/rr-p07-211.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.803694, lon:-48.826636} },
    { id:'vizinhodacobra', pico:'pep', nome:'Vizinho da Cobra',    area:'', lk:'croqui-vizinhodacobra-sends-v1', thumb:'img/rr-p32-279.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.803672, lon:-48.872342} },
    { id:'salaodeguerra',  pico:'pep', nome:'Salão de Guerra',     area:'', lk:'croqui-salaodeguerra-sends-v1',  thumb:'img/rr-p33-284.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.805001, lon:-48.869683} },
    { id:'expedicao',      pico:'pep', nome:'Expedição Segredo e Sociedade Secreta', area:'', lk:'croqui-expedicao-sends-v1', thumb:'img/rr-p48-320.jpg', pdf:'pep-rock-rodeio-2026.pdf', secreto:true /* local secreto, sem coordenadas (Marcelo, 14/12/2026) */ },
    { id:'moco',           pico:'pep', nome:'Mocó',                area:'', lk:'croqui-moco-sends-v1',           thumb:'img/rr-p51-328.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.808757, lon:-48.853253} },
    { id:'valeencantado',  pico:'pep', nome:'Vale Encantado',      area:'', lk:'croqui-valeencantado-sends-v1',  thumb:'img/rr-p64-356.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.803472, lon:-48.856224} },
    { id:'gol',            pico:'pep', nome:'Gol',                 area:'', lk:'croqui-gol-sends-v1',            thumb:'img/rr-p66-361.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.807224, lon:-48.853400} },
    { id:'fyaburn',        pico:'pep', nome:'29 e Fya Burn',       area:'', lk:'croqui-fyaburn-sends-v1',        thumb:'img/rr-p76-386.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.802886, lon:-48.836364} },
    { id:'pista',          pico:'pep', nome:'Pista',               area:'', lk:'croqui-pista-sends-v1',          thumb:'img/rr-p80-396.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.803170, lon:-48.838420} },
    { id:'bosque',         pico:'pep', nome:'Bosque',              area:'', lk:'croqui-bosque-sends-v1',         thumb:'img/rr-p93-429.jpg', pdf:'pep-rock-rodeio-2026.pdf', mapa:{lat:-15.801946, lon:-48.862570} },
    /* 10 setores novos (Marcelo, 17/12/2026): só das planilhas *_farage, ainda sem fotos (a comunidade manda pelas contribuições), sem PDF original;
       mapa = estacionamento do KML Setores_Boulder_Cocal_Estacionamentos. Vale do Lobo e Atlântida: estacionamento a confirmar (fora do mapa). */
    { id:'altatensao',        pico:'pep', nome:'Alta Tensão',        area:'', lk:'croqui-altatensao-sends-v1',        thumb:'../../assets/img/setor-sem-foto.svg', mapa:{lat:-15.810800, lon:-48.809363} },
    { id:'caminhodoleite',    pico:'pep', nome:'Caminho do Leite',   area:'', lk:'croqui-caminhodoleite-sends-v1',    thumb:'../../assets/img/setor-sem-foto.svg', mapa:{lat:-15.808939, lon:-48.812200} },
    { id:'bocadefumo',        pico:'pep', nome:'Boca de Fumo',       area:'', lk:'croqui-bocadefumo-sends-v1',        thumb:'../../assets/img/setor-sem-foto.svg', mapa:{lat:-15.801488, lon:-48.823002} },
    { id:'aerolitos',         pico:'pep', nome:'Aerolitos',          area:'', lk:'croqui-aerolitos-sends-v1',         thumb:'../../assets/img/setor-sem-foto.svg', mapa:{lat:-15.803694, lon:-48.826636} },
    { id:'mesa',              pico:'pep', nome:'Mesa',               area:'', lk:'croqui-mesa-sends-v1',              thumb:'../../assets/img/setor-sem-foto.svg', mapa:{lat:-15.791071, lon:-48.837000} },
    { id:'carrapatos',        pico:'pep', nome:'Carrapatos',         area:'', lk:'croqui-carrapatos-sends-v1',        thumb:'../../assets/img/setor-sem-foto.svg', mapa:{lat:-15.807044, lon:-48.845978} },
    { id:'cidadecenografica', pico:'pep', nome:'Cidade Cenográfica', area:'', lk:'croqui-cidadecenografica-sends-v1', thumb:'../../assets/img/setor-sem-foto.svg', mapa:{lat:-15.806907, lon:-48.849569} },
    { id:'valedasmutucas',    pico:'pep', nome:'Vale das Mutucas',   area:'', lk:'croqui-valedasmutucas-sends-v1',    thumb:'../../assets/img/setor-sem-foto.svg', mapa:{lat:-15.801846, lon:-48.860008} },
    { id:'valedolobo',        pico:'pep', nome:'Vale do Lobo',       area:'', lk:'croqui-valedolobo-sends-v1',        thumb:'../../assets/img/setor-sem-foto.svg' },
    { id:'atlantida',         pico:'pep', nome:'Atlântida',          area:'', lk:'croqui-atlantida-sends-v1',         thumb:'../../assets/img/setor-sem-foto.svg' },
    { id:'trespicos', pico:'pep',    nome:'Três Picos',                 area:'Escalada esportiva no PEP', lk:'croqui-trespicos-sends-v1', thumb:'img/tres-picos-panorama.jpg', pdf:'pep-tres-picos-mini-guia.pdf', sport:true },
    { id:'macaco',    pico:'macaco', nome:'Morro do Macaco',            area:'Primeiro, Segundo e Terceiro patamar', lk:'croqui-macaco-sends-v1', thumb:'img/primeiro-panorama.jpg', pdf:'macaco.pdf', sport:true },
    { id:'cidadedepedra', pico:'cidadedepedra', nome:'Cidade de Pedra',    area:'Pedra do Elefante e Sentinela da Pedra', lk:'croqui-cidadedepedra-sends-v1', thumb:'img/elefante-vias-1-3.jpg', pdf:'cidade-de-pedra.pdf', sport:true },
    { id:'belquior',  pico:'belquior', nome:'Belchior',                 area:'12 setores, do Parque de Diversões ao Avacir', lk:'croqui-belquior-sends-v1', thumb:'img/mapa-principal.jpg', pdf:'belchior-guia.pdf', sport:true },
    { id:'vico',      pico:'vico',   nome:'Vico',                       area:'12 setores, da Carrancas ao Agreste', lk:'croqui-vico-sends-v1', thumb:'img/tailandia.jpg', pdf:'vico-guia.pdf', sport:true },
    { id:'baleia',    pico:'baleia', nome:'Morro da Baleia',            area:'5 setores, do Mezanino à Baixada', lk:'croqui-baleia-sends-v1', thumb:'img/terreo.jpg', pdf:'baleia-guia.pdf', sport:true },
    { id:'pousoalto', pico:'pousoalto', nome:'Serra do Pouso Alto',     area:'6 setores de boulder, do Primeiro Setor à Cidade dos Sonhos', lk:'croqui-pousoalto-sends-v1', thumb:'img/p25-0.jpg', pdf:'pouso-alto-guia.pdf' },
    { id:'fercal',    pico:'fercal', nome:'Fercal',                     area:'Primeiro, Segundo e Terceiro Complexo e Quadrinhos', lk:'croqui-fercal-sends-v1', thumb:'img/primeiro-complexo.jpg', pdf:'fercal-guia.pdf', sport:true }
  ],
  /* Números de EXEMPLO para a pré-visualização das análises.
     Serão substituídos pelos dados reais quando houver um servidor (backend). */
  exemplo: {
    usuarios: { ativos: 64, vencendo: 9, vencidos: 13, naoAssociados: 214 },
    /* [cidade/país, associados (ativos + perto de expirar), não associados (inclui vencidos)] */
    cidades: [['Brasília, Brasil', 41, 118], ['Goiânia, Brasil', 12, 37], ['Pirenópolis, Brasil', 6, 16], ['Anápolis, Brasil', 4, 11],
              ['Alto Paraíso de Goiás, Brasil', 3, 9], ['São Paulo, Brasil', 2, 12], ['Unaí, Brasil', 1, 6], ['Outros países', 0, 18]],
    /* faixas de idade: [faixa, associados, não associados] */
    idades: [['Até 17', 1, 14], ['18 a 24', 12, 61], ['25 a 34', 31, 82], ['35 a 44', 19, 38], ['45 a 54', 8, 22], ['55 ou mais', 2, 10]],
    cadenasPorPico: {
      pep:      { total: 1240, porFaixa:[512, 438, 214, 66, 10], escaladores: 61 },
      macaco:   { total: 386,  porFaixa:[120, 151, 89, 24, 2],   escaladores: 34 },
      belquior: null, vico: null, fercal: null
    },
    mensal: { meses:['jul','ago','set','out','nov','dez'], pep:[140,188,231,265,244,172], macaco:[41,57,66,80,83,59] }
  }
};
