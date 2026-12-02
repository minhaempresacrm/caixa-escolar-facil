/**
 * Controlador Principal — Caixa Escolar Fácil (v2: Caixas -> Tópicos -> Entradas e Saídas)
 * - Fluxo enxuto e intuitivo: Minhas Caixas -> Abrir Caixa -> Tópicos (Contas/Informações) -> Abas de Colocar/Tirar Dinheiro
 * - Zero innerHTML com dados do usuário (proteção nativa contra XSS)
 */

import {
  formatarDinheiro,
  textoParaCentavos,
  calcularResumoFinanceiro,
  formatarDataBR,
} from './money.js';
import { gerarHashPin, controleTentativas } from './security.js';
import {
  carregarEstadoEscola,
  salvarEstadoEscola,
  criarCaixa,
  editarCaixa,
  excluirCaixa,
  criarTopico,
  editarTopico,
  excluirTopico,
  adicionarMovimentacao,
  atualizarMovimentacao,
  vincularNotinhaNaMovimentacao,
  removerMovimentacao,
  limparExemplosDemonstracao,
  atualizarConfiguracoesEscola,
  obterSessaoLembrada,
  definirSessaoLembrada,
  obterPreferenciaLetraMaior,
  salvarPreferenciaLetraMaior,
} from './storage.js';
import {
  processarArquivoNotinha,
  salvarAnexo,
  obterAnexo,
  removerAnexo,
} from './attachments.js';
import {
  exportarBackupCompleto,
  lerEValidarArquivoBackup,
} from './cloud.js';
import { criarIcone } from './icons.js';

const estadoUI = {
  dados: null,
  pinDigitado: '',
  caixaAbertaId: null,
  topicoAtivoId: null,
  abaDinheiroAtiva: 'extrato', // 'extrato' | 'entrada' | 'gasto'

  // Edição em modais / formulário
  caixaEmEdicaoId: null,
  topicoEmEdicaoId: null,
  movEmEdicaoId: null,
  anexoPendente: null,
  anexoOriginalId: null,
  movIdParaAnexoRapido: null,
  acaoConfirmacaoPendente: null,
  zoomAtualPercentual: 100,
};

const el = {
  avisoSistema: document.getElementById('aviso-sistema'),
  telaAcesso: document.getElementById('tela-acesso'),
  appPrincipal: document.getElementById('app-principal'),
  subtituloEscola: document.getElementById('subtitulo-escola'),
  textoDicaPin: document.getElementById('texto-dica-pin'),
  topoNomeEscola: document.getElementById('topo-nome-escola'),
  pinBolinhas: document.querySelectorAll('.pin-bolinha'),
  erroPin: document.getElementById('erro-pin'),
  chkLembrar: document.getElementById('chk-lembrar-aparelho'),
  btnAumentarLetra: document.getElementById('btn-aumentar-letra'),
  textoBtnLetra: document.getElementById('texto-btn-letra'),
  btnConfigEscola: document.getElementById('btn-config-escola'),
  btnSair: document.getElementById('btn-sair'),

  // Tela 1: Caixas
  telaCaixas: document.getElementById('tela-caixas'),
  faixaExemplo: document.getElementById('faixa-exemplo'),
  btnLimparExemplos: document.getElementById('btn-limpar-exemplos'),
  geralEntradas: document.getElementById('geral-entradas'),
  geralSaidas: document.getElementById('geral-saidas'),
  geralSaldo: document.getElementById('geral-saldo'),
  cartaoGeralSaldo: document.getElementById('cartao-geral-saldo'),
  btnNovaCaixa: document.getElementById('btn-nova-caixa'),
  gradeCaixas: document.getElementById('grade-caixas'),

  // Tela 2: Dentro da Caixa
  telaCaixaDetalhe: document.getElementById('tela-caixa-detalhe'),
  btnVoltarCaixas: document.getElementById('btn-voltar-caixas'),
  btnEditarCaixaAtual: document.getElementById('btn-editar-caixa-atual'),
  btnWhatsappCaixa: document.getElementById('btn-whatsapp-caixa'),
  btnImprimirCaixa: document.getElementById('btn-imprimir-caixa'),
  detalheCaixaNome: document.getElementById('detalhe-caixa-nome'),
  detalheCaixaDesc: document.getElementById('detalhe-caixa-desc'),
  caixaTotalEntradas: document.getElementById('caixa-total-entradas'),
  caixaTotalSaidas: document.getElementById('caixa-total-saidas'),
  caixaTotalSaldo: document.getElementById('caixa-total-saldo'),
  listaAbasTopicos: document.getElementById('lista-abas-topicos'),

  // Tópico selecionado
  topicoAtivoNome: document.getElementById('topico-ativo-nome'),
  btnEditarTopicoAtual: document.getElementById('btn-editar-topico-atual'),
  topicoInfoConta: document.getElementById('topico-info-conta'),
  topicoInfoOrigem: document.getElementById('topico-info-origem'),
  topicoInfoObs: document.getElementById('topico-info-obs'),
  topicoTotalEntradas: document.getElementById('topico-total-entradas'),
  topicoTotalSaidas: document.getElementById('topico-total-saidas'),
  topicoTotalSaldo: document.getElementById('topico-total-saldo'),

  // Abas internas de dinheiro
  abaBtnExtrato: document.getElementById('aba-btn-extrato'),
  abaBtnEntrada: document.getElementById('aba-btn-entrada'),
  abaBtnSaida: document.getElementById('aba-btn-saida'),
  painelAbaExtrato: document.getElementById('painel-aba-extrato'),
  painelAbaFormulario: document.getElementById('painel-aba-formulario'),
  contadorMovimentacoes: document.getElementById('contador-movimentacoes'),
  listaMovimentacoes: document.getElementById('lista-movimentacoes'),

  // Formulário direto de dinheiro
  formMovimentacao: document.getElementById('form-movimentacao'),
  tituloFormMov: document.getElementById('titulo-form-mov'),
  inputMovValor: document.getElementById('input-mov-valor'),
  inputMovData: document.getElementById('input-mov-data'),
  rotuloMovDescricao: document.getElementById('rotulo-mov-descricao'),
  inputMovDescricao: document.getElementById('input-mov-descricao'),
  btnMovCamera: document.getElementById('btn-mov-camera'),
  btnMovArquivo: document.getElementById('btn-mov-arquivo'),
  inputMovCamera: document.getElementById('input-mov-camera'),
  inputMovArquivo: document.getElementById('input-mov-arquivo'),
  previewMovBox: document.getElementById('preview-mov-box'),
  previewMovConteudo: document.getElementById('preview-mov-conteudo'),
  btnMovZoom: document.getElementById('btn-mov-zoom'),
  btnMovRemoverFoto: document.getElementById('btn-mov-remover-foto'),
  btnCancelarEdicaoMov: document.getElementById('btn-cancelar-edicao-mov'),
  btnSalvarMov: document.getElementById('btn-salvar-mov'),

  // Modal Caixa
  modalCaixa: document.getElementById('modal-caixa'),
  tituloModalCaixa: document.getElementById('titulo-modal-caixa'),
  formCaixa: document.getElementById('form-caixa'),
  inputCaixaNome: document.getElementById('input-caixa-nome'),
  inputCaixaDesc: document.getElementById('input-caixa-desc'),
  btnExcluirCaixa: document.getElementById('btn-excluir-caixa'),
  btnCancelarCaixa: document.getElementById('btn-cancelar-caixa'),
  btnSalvarCaixa: document.getElementById('btn-salvar-caixa'),

  // Modal Tópico
  modalTopico: document.getElementById('modal-topico'),
  tituloModalTopico: document.getElementById('titulo-modal-topico'),
  formTopico: document.getElementById('form-topico'),
  inputTopicoNome: document.getElementById('input-topico-nome'),
  inputTopicoConta: document.getElementById('input-topico-conta'),
  inputTopicoOrigem: document.getElementById('input-topico-origem'),
  inputTopicoObs: document.getElementById('input-topico-obs'),
  btnExcluirTopico: document.getElementById('btn-excluir-topico'),
  btnCancelarTopico: document.getElementById('btn-cancelar-topico'),
  btnSalvarTopico: document.getElementById('btn-salvar-topico'),

  // Modal Config / Backup
  modalConfigEscola: document.getElementById('modal-config-escola'),
  formConfigEscola: document.getElementById('form-config-escola'),
  inputConfigNomeEscola: document.getElementById('input-config-nome-escola'),
  inputConfigNovoPin: document.getElementById('input-config-novo-pin'),
  inputConfigConfirmaPin: document.getElementById('input-config-confirma-pin'),
  btnCancelarConfig: document.getElementById('btn-cancelar-config'),
  btnBaixarBackup: document.getElementById('btn-baixar-backup'),
  btnRestaurarBackup: document.getElementById('btn-restaurar-backup'),
  inputArquivoBackup: document.getElementById('input-arquivo-backup'),

  // Modal Zoom e Confirmação
  modalVisualizarNotinha: document.getElementById('modal-visualizar-notinha'),
  btnFecharNotinha: document.getElementById('btn-fechar-notinha'),
  controlesZoomNotinha: document.getElementById('controles-zoom-notinha'),
  btnZoomMais: document.getElementById('btn-zoom-mais'),
  btnZoomMenos: document.getElementById('btn-zoom-menos'),
  btnZoomNormal: document.getElementById('btn-zoom-normal'),
  areaImagemNotinha: document.getElementById('area-imagem-notinha'),

  modalConfirmacao: document.getElementById('modal-confirmacao'),
  tituloConfirmacao: document.getElementById('titulo-confirmacao'),
  textoConfirmacao: document.getElementById('texto-confirmacao'),
  btnConfirmacaoNao: document.getElementById('btn-confirmacao-nao'),
  btnConfirmacaoSim: document.getElementById('btn-confirmacao-sim'),
  inputAnexoRapido: document.getElementById('input-anexo-rapido'),

  // Impressão
  relatorioNomeEscola: document.getElementById('relatorio-nome-escola'),
  relatorioNomeCaixa: document.getElementById('relatorio-nome-caixa'),
  relatorioDataGeracao: document.getElementById('relatorio-data-geracao'),
  relatorioTotalEntradas: document.getElementById('relatorio-total-entradas'),
  relatorioTotalSaidas: document.getElementById('relatorio-total-saidas'),
  relatorioTotalSaldo: document.getElementById('relatorio-total-saldo'),
  relatorioCorpoTopicos: document.getElementById('relatorio-corpo-topicos'),
};

let timerAviso = null;

function mostrarAviso(mensagem, tipo = 'sucesso') {
  el.avisoSistema.textContent = mensagem;
  el.avisoSistema.className = 'aviso-sistema' + (tipo === 'erro' ? ' aviso-erro' : '');
  el.avisoSistema.hidden = false;
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => {
    el.avisoSistema.hidden = true;
  }, 4000);
}

function obterDataHojeIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatarMascaraCentavos(textoBruto) {
  const apenasDigitos = String(textoBruto).replace(/\D/g, '');
  if (!apenasDigitos) return '';
  const centavos = Number(apenasDigitos);
  if (!Number.isFinite(centavos) || centavos === 0) return '';
  return (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function aplicarPreferenciaLetra(ativa) {
  document.body.classList.toggle('letra-extra-grande', ativa);
  el.textoBtnLetra.textContent = ativa ? 'Letra Normal' : 'Letra Maior';
}

/* ==========================================================================
   ACESSO (PIN DE 4 NÚMEROS)
   ========================================================================== */
function atualizarBolinhasPin() {
  el.pinBolinhas.forEach((b, i) => b.classList.toggle('preenchida', i < estadoUI.pinDigitado.length));
}

function atualizarDicaPinAcesso() {
  el.textoDicaPin.parentElement.hidden = !estadoUI.dados.escola.usandoPinPadrao;
}

async function verificarPinCompleto() {
  const seg = controleTentativas.segundosRestantesBloqueio();
  if (seg > 0) {
    el.erroPin.textContent = `Muitas tentativas erradas. Aguarde ${seg} segundos.`;
    el.erroPin.hidden = false;
    estadoUI.pinDigitado = '';
    atualizarBolinhasPin();
    return;
  }

  const hash = await gerarHashPin(estadoUI.pinDigitado);
  if (hash === estadoUI.dados.escola.pinHash) {
    controleTentativas.limpar();
    definirSessaoLembrada(el.chkLembrar.checked);
    estadoUI.pinDigitado = '';
    atualizarBolinhasPin();
    el.erroPin.hidden = true;
    abrirSistema();
    mostrarAviso('Sistema aberto com segurança.');
  } else {
    const res = controleTentativas.registrarErro();
    estadoUI.pinDigitado = '';
    atualizarBolinhasPin();
    el.erroPin.textContent = res.bloqueadoSegundos > 0
      ? `Senha incorreta 5 vezes. Aguarde ${res.bloqueadoSegundos} segundos.`
      : `Senha incorreta. Restam ${res.restantesAntesBloqueio} tentativas.`;
    el.erroPin.hidden = false;
  }
}

function digitarNumeroPin(digito) {
  el.erroPin.hidden = true;
  if (estadoUI.pinDigitado.length >= 4) return;
  estadoUI.pinDigitado += digito;
  atualizarBolinhasPin();
  if (estadoUI.pinDigitado.length === 4) {
    setTimeout(verificarPinCompleto, 120);
  }
}

function abrirSistema() {
  el.telaAcesso.hidden = true;
  el.appPrincipal.hidden = false;
  el.topoNomeEscola.textContent = estadoUI.dados.escola.nome;
  irParaTelaCaixas();
}

function sairSistema() {
  definirSessaoLembrada(false);
  estadoUI.pinDigitado = '';
  atualizarBolinhasPin();
  el.erroPin.hidden = true;
  el.subtituloEscola.textContent = estadoUI.dados.escola.nome;
  atualizarDicaPinAcesso();
  el.appPrincipal.hidden = true;
  el.telaAcesso.hidden = false;
  mostrarAviso('Você saiu com segurança.');
}

/* ==========================================================================
   NAVEGAÇÃO: TELA 1 (MINHAS CAIXAS) <-> TELA 2 (DENTRO DA CAIXA)
   ========================================================================== */
function irParaTelaCaixas() {
  estadoUI.caixaAbertaId = null;
  estadoUI.topicoAtivoId = null;
  estadoUI.movEmEdicaoId = null;
  el.telaCaixaDetalhe.hidden = true;
  el.telaCaixas.hidden = false;
  renderizarTelaCaixas();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function abrirCaixa(caixaId) {
  const caixa = estadoUI.dados.caixas.find((c) => c.id === caixaId);
  if (!caixa) return;

  estadoUI.caixaAbertaId = caixa.id;
  estadoUI.topicoAtivoId = caixa.topicos[0] ? caixa.topicos[0].id : null;
  estadoUI.abaDinheiroAtiva = 'extrato';
  estadoUI.movEmEdicaoId = null;
  estadoUI.anexoPendente = null;

  el.telaCaixas.hidden = true;
  el.telaCaixaDetalhe.hidden = false;
  renderizarTelaCaixaDetalhe();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ==========================================================================
   RENDERIZAÇÃO TELA 1: MINHAS CAIXAS
   ========================================================================== */
function renderizarTelaCaixas() {
  el.faixaExemplo.hidden = !estadoUI.dados.modoDemonstracao;
  el.topoNomeEscola.textContent = estadoUI.dados.escola.nome;

  // Resumo geral de todas as caixas
  const geral = calcularResumoFinanceiro(estadoUI.dados.movimentacoes);
  el.geralEntradas.textContent = formatarDinheiro(geral.entradasCentavos);
  el.geralSaidas.textContent = formatarDinheiro(geral.gastosCentavos);
  el.geralSaldo.textContent = formatarDinheiro(geral.saldoCentavos);
  el.cartaoGeralSaldo.classList.toggle('saldo-negativo', geral.saldoCentavos < 0);

  el.gradeCaixas.textContent = '';

  if (estadoUI.dados.caixas.length === 0) {
    const vazio = document.createElement('div');
    vazio.className = 'estado-vazio';
    vazio.style.gridColumn = '1 / -1';
    vazio.textContent = 'Nenhuma caixa criada ainda. Clique em "Criar Nova Caixa" para começar.';
    el.gradeCaixas.appendChild(vazio);
    return;
  }

  for (const caixa of estadoUI.dados.caixas) {
    const movsCaixa = estadoUI.dados.movimentacoes.filter((m) => m.caixaId === caixa.id);
    const resumo = calcularResumoFinanceiro(movsCaixa);

    const card = document.createElement('article');
    card.className = 'cartao-caixa';

    const topo = document.createElement('div');
    topo.className = 'caixa-topo';

    const infoTopo = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.className = 'caixa-titulo';
    h3.textContent = caixa.nome;
    infoTopo.appendChild(h3);

    if (caixa.descricao) {
      const pDesc = document.createElement('p');
      pDesc.className = 'caixa-desc';
      pDesc.textContent = caixa.descricao;
      infoTopo.appendChild(pDesc);
    }
    topo.appendChild(infoTopo);

    // Lista visual dos tópicos dentro desta caixa
    const chips = document.createElement('div');
    chips.className = 'caixa-topicos-chips';
    for (const top of caixa.topicos) {
      const chip = document.createElement('span');
      chip.className = 'chip-topico';
      chip.textContent = top.nome;
      chips.appendChild(chip);
    }

    // Valores da caixa
    const boxVal = document.createElement('div');
    boxVal.className = 'caixa-valores-box';

    const lEnt = document.createElement('div');
    lEnt.className = 'caixa-linha-val';
    const sEnt1 = document.createElement('span');
    sEnt1.textContent = 'Entrou:';
    const sEnt2 = document.createElement('strong');
    sEnt2.className = 'valor-verde';
    sEnt2.textContent = formatarDinheiro(resumo.entradasCentavos);
    lEnt.append(sEnt1, sEnt2);

    const lSai = document.createElement('div');
    lSai.className = 'caixa-linha-val';
    const sSai1 = document.createElement('span');
    sSai1.textContent = 'Saiu:';
    const sSai2 = document.createElement('strong');
    sSai2.className = 'valor-vermelho';
    sSai2.textContent = formatarDinheiro(resumo.gastosCentavos);
    lSai.append(sSai1, sSai2);

    const lSal = document.createElement('div');
    lSal.className = 'caixa-linha-val caixa-linha-saldo';
    const sSal1 = document.createElement('span');
    sSal1.textContent = 'Sobrando:';
    const sSal2 = document.createElement('strong');
    sSal2.className = resumo.saldoCentavos < 0 ? 'valor-vermelho' : 'valor-azul';
    sSal2.textContent = formatarDinheiro(resumo.saldoCentavos);
    lSal.append(sSal1, sSal2);

    boxVal.append(lEnt, lSai, lSal);

    // Botões da caixa
    const acoes = document.createElement('div');
    acoes.className = 'caixa-acoes';

    const btnAbrir = document.createElement('button');
    btnAbrir.type = 'button';
    btnAbrir.className = 'btn-abrir-caixa';
    btnAbrir.textContent = 'Abrir Caixa';
    btnAbrir.addEventListener('click', () => abrirCaixa(caixa.id));

    const btnEditar = document.createElement('button');
    btnEditar.type = 'button';
    btnEditar.className = 'btn-editar-caixa-card';
    btnEditar.textContent = 'Editar';
    btnEditar.addEventListener('click', () => abrirModalEditarCaixa(caixa));

    acoes.append(btnAbrir, btnEditar);
    card.append(topo, chips, boxVal, acoes);
    el.gradeCaixas.appendChild(card);
  }
}

/* ==========================================================================
   RENDERIZAÇÃO TELA 2: DENTRO DA CAIXA -> TÓPICOS -> ABAS DE DINHEIRO
   ========================================================================== */
function obterCaixaAberta() {
  return estadoUI.dados.caixas.find((c) => c.id === estadoUI.caixaAbertaId) || null;
}

function obterTopicoAtivo(caixa) {
  if (!caixa || !caixa.topicos.length) return null;
  let top = caixa.topicos.find((t) => t.id === estadoUI.topicoAtivoId);
  if (!top) {
    top = caixa.topicos[0];
    estadoUI.topicoAtivoId = top.id;
  }
  return top;
}

function renderizarTelaCaixaDetalhe() {
  const caixa = obterCaixaAberta();
  if (!caixa) {
    irParaTelaCaixas();
    return;
  }

  el.detalheCaixaNome.textContent = caixa.nome;
  el.detalheCaixaDesc.textContent = caixa.descricao || 'Organize os tópicos, contas e movimentações desta caixa.';

  // Totais da caixa inteira
  const movsCaixa = estadoUI.dados.movimentacoes.filter((m) => m.caixaId === caixa.id);
  const resumoCaixa = calcularResumoFinanceiro(movsCaixa);
  el.caixaTotalEntradas.textContent = formatarDinheiro(resumoCaixa.entradasCentavos);
  el.caixaTotalSaidas.textContent = formatarDinheiro(resumoCaixa.gastosCentavos);
  el.caixaTotalSaldo.textContent = formatarDinheiro(resumoCaixa.saldoCentavos);

  // Abas de Tópicos
  const topicoAtivo = obterTopicoAtivo(caixa);
  el.listaAbasTopicos.textContent = '';

  for (const top of caixa.topicos) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const ativo = topicoAtivo && top.id === topicoAtivo.id;
    btn.className = 'aba-topico' + (ativo ? ' ativa' : '');
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(ativo));
    btn.append(criarIcone('verba', 18), document.createTextNode(top.nome));
    btn.addEventListener('click', () => {
      estadoUI.topicoAtivoId = top.id;
      estadoUI.movEmEdicaoId = null;
      estadoUI.anexoPendente = null;
      estadoUI.abaDinheiroAtiva = 'extrato';
      renderizarTelaCaixaDetalhe();
    });
    el.listaAbasTopicos.appendChild(btn);
  }

  const btnNovoTopico = document.createElement('button');
  btnNovoTopico.type = 'button';
  btnNovoTopico.className = 'aba-topico aba-novo-topico';
  btnNovoTopico.append(criarIcone('mais', 18), document.createTextNode('Novo Tópico'));
  btnNovoTopico.addEventListener('click', abrirModalNovoTopico);
  el.listaAbasTopicos.appendChild(btnNovoTopico);

  if (!topicoAtivo) return;

  // Dados e Informações do Tópico Selecionado
  el.topicoAtivoNome.textContent = topicoAtivo.nome;

  el.topicoInfoConta.textContent = topicoAtivo.contaInfo || 'Não informada (clique em "Editar Tópico e Informações" para anotar)';
  el.topicoInfoConta.classList.toggle('vazio', !topicoAtivo.contaInfo);

  el.topicoInfoOrigem.textContent = topicoAtivo.origemVerba || 'Não informada';
  el.topicoInfoOrigem.classList.toggle('vazio', !topicoAtivo.origemVerba);

  el.topicoInfoObs.textContent = topicoAtivo.observacoes || 'Nenhuma anotação cadastrada neste tópico.';
  el.topicoInfoObs.classList.toggle('vazio', !topicoAtivo.observacoes);

  // Totais somente do tópico selecionado
  const movsTopico = movsCaixa
    .filter((m) => m.topicoId === topicoAtivo.id)
    .sort((a, b) => (b.data || '').localeCompare(a.data || ''));

  const resumoTopico = calcularResumoFinanceiro(movsTopico);
  el.topicoTotalEntradas.textContent = formatarDinheiro(resumoTopico.entradasCentavos);
  el.topicoTotalSaidas.textContent = formatarDinheiro(resumoTopico.gastosCentavos);
  el.topicoTotalSaldo.textContent = formatarDinheiro(resumoTopico.saldoCentavos);

  atualizarAbasInternasDinheiro(movsTopico);
}

function atualizarAbasInternasDinheiro(movsTopico) {
  const aba = estadoUI.abaDinheiroAtiva;
  el.abaBtnExtrato.classList.toggle('ativa', aba === 'extrato');
  el.abaBtnEntrada.classList.toggle('ativa', aba === 'entrada');
  el.abaBtnSaida.classList.toggle('ativa', aba === 'gasto');

  if (aba === 'extrato') {
    el.painelAbaExtrato.hidden = false;
    el.painelAbaFormulario.hidden = true;
    renderizarListaMovimentacoes(movsTopico);
  } else {
    el.painelAbaExtrato.hidden = true;
    el.painelAbaFormulario.hidden = false;
    prepararVisualFormularioDinheiro(aba);
  }
}

function prepararVisualFormularioDinheiro(tipo) {
  const ehEntrada = tipo === 'entrada';
  const editando = Boolean(estadoUI.movEmEdicaoId);

  el.tituloFormMov.textContent = editando
    ? 'Corrigir Lançamento'
    : (ehEntrada ? 'Colocar Dinheiro neste Tópico (Entrada)' : 'Tirar Dinheiro deste Tópico (Saída / Gasto)');

  el.rotuloMovDescricao.textContent = ehEntrada
    ? 'De onde veio este dinheiro / Informação'
    : 'No que este dinheiro foi usado / Descrição';

  el.inputMovDescricao.placeholder = ehEntrada
    ? 'Ex.: Repasse PDDE, depósito na conta, saldo transferido...'
    : 'Ex.: Compra de papel sulfite, pagamento de encanador...';

  el.btnSalvarMov.className = 'btn-gigante ' + (ehEntrada ? 'btn-verde-solido' : 'btn-vermelho-solido');
  el.btnSalvarMov.textContent = editando
    ? 'Salvar Correção'
    : (ehEntrada ? 'Guardar Entrada de Dinheiro' : 'Guardar Saída de Dinheiro');

  el.btnCancelarEdicaoMov.hidden = !editando;

  if (!editando && !el.inputMovData.value) {
    el.inputMovData.value = obterDataHojeIso();
  }

  renderizarPreviewAnexoMov();
}

function limparFormularioDinheiro() {
  estadoUI.movEmEdicaoId = null;
  estadoUI.anexoOriginalId = null;
  estadoUI.anexoPendente = null;
  el.inputMovValor.value = '';
  el.inputMovData.value = obterDataHojeIso();
  el.inputMovDescricao.value = '';
  el.inputMovCamera.value = '';
  el.inputMovArquivo.value = '';
  renderizarPreviewAnexoMov();
}

function renderizarPreviewAnexoMov() {
  el.previewMovConteudo.textContent = '';
  const anexo = estadoUI.anexoPendente;
  if (!anexo) {
    el.previewMovBox.hidden = true;
    return;
  }

  el.previewMovBox.hidden = false;
  if (anexo.tipo === 'application/pdf') {
    const div = document.createElement('div');
    div.className = 'preview-pdf-cartao';
    div.textContent = `Arquivo PDF anexado: ${anexo.nomeArquivo || 'comprovante.pdf'}`;
    el.previewMovConteudo.appendChild(div);
  } else {
    const img = document.createElement('img');
    img.src = anexo.dataUrl;
    img.alt = 'Foto da notinha';
    el.previewMovConteudo.appendChild(img);
  }
}

function renderizarListaMovimentacoes(movsTopico) {
  el.listaMovimentacoes.textContent = '';
  el.contadorMovimentacoes.textContent =
    movsTopico.length === 1 ? '1 lançamento' : `${movsTopico.length} lançamentos`;

  if (movsTopico.length === 0) {
    const vazio = document.createElement('div');
    vazio.className = 'estado-vazio';
    vazio.textContent = 'Nenhum dinheiro anotado neste tópico ainda. Use as abas "+ Colocar Dinheiro" ou "- Tirar Dinheiro" acima.';
    el.listaMovimentacoes.appendChild(vazio);
    return;
  }

  for (const mov of movsTopico) {
    const card = document.createElement('article');
    card.className = `cartao-mov tipo-${mov.tipo}`;

    const info = document.createElement('div');
    info.className = 'mov-info';

    const meta = document.createElement('div');
    meta.className = 'mov-meta';

    const badge = document.createElement('span');
    badge.className = `badge-tipo ${mov.tipo === 'entrada' ? 'badge-entrada' : 'badge-gasto'}`;
    badge.textContent = mov.tipo === 'entrada' ? 'Entrou' : 'Saiu';

    const dataSpan = document.createElement('span');
    dataSpan.textContent = formatarDataBR(mov.data);
    meta.append(badge, dataSpan);

    const desc = document.createElement('p');
    desc.className = 'mov-desc';
    desc.textContent = mov.descricao;

    const acoes = document.createElement('div');
    acoes.className = 'mov-acoes';

    if (mov.temNotinha && mov.anexoId) {
      const btnVer = document.createElement('button');
      btnVer.type = 'button';
      btnVer.className = 'btn-secundario';
      btnVer.textContent = 'Ver Notinha (Zoom)';
      btnVer.addEventListener('click', () => abrirNotinhaSalva(mov.anexoId));
      acoes.appendChild(btnVer);
    } else {
      const btnAnexar = document.createElement('button');
      btnAnexar.type = 'button';
      btnAnexar.className = 'btn-secundario';
      btnAnexar.textContent = 'Anexar Foto';
      btnAnexar.addEventListener('click', () => {
        estadoUI.movIdParaAnexoRapido = mov.id;
        el.inputAnexoRapido.value = '';
        el.inputAnexoRapido.click();
      });
      acoes.appendChild(btnAnexar);
    }

    const btnCorrigir = document.createElement('button');
    btnCorrigir.type = 'button';
    btnCorrigir.className = 'btn-secundario';
    btnCorrigir.textContent = 'Corrigir';
    btnCorrigir.addEventListener('click', () => abrirMovParaCorrecao(mov));
    acoes.appendChild(btnCorrigir);

    const btnApagar = document.createElement('button');
    btnApagar.type = 'button';
    btnApagar.className = 'btn-acao-apagar';
    btnApagar.textContent = 'Apagar';
    btnApagar.addEventListener('click', () => {
      abrirConfirmacao(
        'Apagar este lançamento?',
        `"${mov.descricao}" no valor de ${formatarDinheiro(mov.valorCentavos)}. O saldo será atualizado automaticamente.`,
        async () => {
          const rem = removerMovimentacao(estadoUI.dados, mov.id);
          if (rem && rem.anexoId) {
            removerAnexo(rem.anexoId).catch(() => {});
          }
          renderizarTelaCaixaDetalhe();
          mostrarAviso('Lançamento apagado.');
        }
      );
    });
    acoes.appendChild(btnApagar);

    info.append(meta, desc, acoes);

    const valBloco = document.createElement('div');
    valBloco.className = 'mov-valor-bloco';
    const valP = document.createElement('p');
    valP.className = `mov-valor ${mov.tipo === 'entrada' ? 'valor-verde' : 'valor-vermelho'}`;
    valP.textContent = `${mov.tipo === 'entrada' ? '+ ' : '- '}${formatarDinheiro(mov.valorCentavos)}`;
    valBloco.appendChild(valP);

    card.append(info, valBloco);
    el.listaMovimentacoes.appendChild(card);
  }
}

async function abrirMovParaCorrecao(mov) {
  estadoUI.movEmEdicaoId = mov.id;
  estadoUI.anexoOriginalId = mov.anexoId || null;
  estadoUI.anexoPendente = null;
  estadoUI.abaDinheiroAtiva = mov.tipo;

  el.inputMovValor.value = formatarMascaraCentavos(String(mov.valorCentavos));
  el.inputMovData.value = mov.data || obterDataHojeIso();
  el.inputMovDescricao.value = mov.descricao || '';

  if (mov.anexoId) {
    try {
      const anexo = await obterAnexo(mov.anexoId);
      if (anexo) estadoUI.anexoPendente = anexo;
    } catch {}
  }

  renderizarTelaCaixaDetalhe();
}

/* ==========================================================================
   MODAIS: CAIXA, TÓPICO, CONFIGURAÇÕES, ZOOM E CONFIRMAÇÃO
   ========================================================================== */
function abrirModalNovaCaixa() {
  estadoUI.caixaEmEdicaoId = null;
  el.tituloModalCaixa.textContent = 'Criar Nova Caixa';
  el.btnSalvarCaixa.textContent = 'Criar Caixa';
  el.btnExcluirCaixa.hidden = true;
  el.inputCaixaNome.value = '';
  el.inputCaixaDesc.value = '';
  el.modalCaixa.hidden = false;
  setTimeout(() => el.inputCaixaNome.focus(), 40);
}

function abrirModalEditarCaixa(caixa) {
  estadoUI.caixaEmEdicaoId = caixa.id;
  el.tituloModalCaixa.textContent = 'Editar Caixa';
  el.btnSalvarCaixa.textContent = 'Salvar Alterações';
  el.btnExcluirCaixa.hidden = false;
  el.inputCaixaNome.value = caixa.nome;
  el.inputCaixaDesc.value = caixa.descricao || '';
  el.modalCaixa.hidden = false;
  setTimeout(() => {
    el.inputCaixaNome.focus();
    el.inputCaixaNome.select();
  }, 40);
}

function abrirModalNovoTopico() {
  estadoUI.topicoEmEdicaoId = null;
  el.tituloModalTopico.textContent = 'Novo Tópico nesta Caixa';
  el.btnSalvarTopico.textContent = 'Criar Tópico';
  el.btnExcluirTopico.hidden = true;
  el.inputTopicoNome.value = '';
  el.inputTopicoConta.value = '';
  el.inputTopicoOrigem.value = '';
  el.inputTopicoObs.value = '';
  el.modalTopico.hidden = false;
  setTimeout(() => el.inputTopicoNome.focus(), 40);
}

function abrirModalEditarTopico(topico) {
  estadoUI.topicoEmEdicaoId = topico.id;
  el.tituloModalTopico.textContent = 'Editar Tópico e Informações';
  el.btnSalvarTopico.textContent = 'Salvar Alterações';
  el.btnExcluirTopico.hidden = false;
  el.inputTopicoNome.value = topico.nome;
  el.inputTopicoConta.value = topico.contaInfo || '';
  el.inputTopicoOrigem.value = topico.origemVerba || '';
  el.inputTopicoObs.value = topico.observacoes || '';
  el.modalTopico.hidden = false;
  setTimeout(() => el.inputTopicoNome.focus(), 40);
}

function abrirConfirmacao(titulo, mensagem, aoConfirmar) {
  el.tituloConfirmacao.textContent = titulo;
  el.textoConfirmacao.textContent = mensagem;
  estadoUI.acaoConfirmacaoPendente = aoConfirmar;
  el.modalConfirmacao.hidden = false;
}

/* ==========================================================================
   VISUALIZADOR DE NOTINHA, WHATSAPP E IMPRESSÃO DA CAIXA
   ========================================================================== */
function abrirVisualizadorDeAnexo(anexo) {
  el.areaImagemNotinha.textContent = '';
  estadoUI.zoomAtualPercentual = 100;

  if (anexo.tipo === 'application/pdf') {
    el.controlesZoomNotinha.hidden = true;
    const aviso = document.createElement('div');
    aviso.className = 'preview-pdf-cartao';
    aviso.textContent = `Arquivo PDF: ${anexo.nomeArquivo || 'comprovante.pdf'}`;
    const link = document.createElement('a');
    link.href = anexo.dataUrl;
    link.download = anexo.nomeArquivo || 'comprovante.pdf';
    link.className = 'btn-primario-grande';
    link.style.marginTop = '16px';
    link.style.textDecoration = 'none';
    link.textContent = 'Baixar / Abrir PDF';
    el.areaImagemNotinha.append(aviso, link);
  } else {
    el.controlesZoomNotinha.hidden = false;
    const img = document.createElement('img');
    img.src = anexo.dataUrl;
    img.alt = 'Foto ampliada da notinha';
    img.style.width = '100%';
    el.areaImagemNotinha.appendChild(img);
  }

  el.modalVisualizarNotinha.hidden = false;
}

async function abrirNotinhaSalva(anexoId) {
  try {
    const anexo = await obterAnexo(anexoId);
    if (!anexo) {
      mostrarAviso('Foto não encontrada neste aparelho.', 'erro');
      return;
    }
    abrirVisualizadorDeAnexo(anexo);
  } catch {
    mostrarAviso('Erro ao abrir a foto.', 'erro');
  }
}

function compartilharCaixaWhatsApp() {
  const caixa = obterCaixaAberta();
  if (!caixa) return;

  const movsCaixa = estadoUI.dados.movimentacoes.filter((m) => m.caixaId === caixa.id);
  const resumo = calcularResumoFinanceiro(movsCaixa);

  let txt = `*RESUMO DA CAIXA: ${caixa.nome.toUpperCase()}*\n`;
  txt += `*Escola:* ${estadoUI.dados.escola.nome}\n`;
  txt += `*Data:* ${formatarDataBR(obterDataHojeIso())}\n\n`;
  txt += `- Total que Entrou: ${formatarDinheiro(resumo.entradasCentavos)}\n`;
  txt += `- Total que Saiu: ${formatarDinheiro(resumo.gastosCentavos)}\n`;
  txt += `- *Sobrando: ${formatarDinheiro(resumo.saldoCentavos)}*\n\n`;

  for (const top of caixa.topicos) {
    const movsTop = movsCaixa.filter((m) => m.topicoId === top.id);
    const rTop = calcularResumoFinanceiro(movsTop);
    txt += `*Tópico: ${top.nome}*\n`;
    if (top.contaInfo) txt += `Conta: ${top.contaInfo}\n`;
    if (top.origemVerba) txt += `Origem: ${top.origemVerba}\n`;
    txt += `Entrou: ${formatarDinheiro(rTop.entradasCentavos)} | Saiu: ${formatarDinheiro(rTop.gastosCentavos)} | Sobrou: ${formatarDinheiro(rTop.saldoCentavos)}\n\n`;
  }

  window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener,noreferrer');
}

function imprimirCaixa() {
  const caixa = obterCaixaAberta();
  if (!caixa) return;

  const movsCaixa = estadoUI.dados.movimentacoes.filter((m) => m.caixaId === caixa.id);
  const resumo = calcularResumoFinanceiro(movsCaixa);

  el.relatorioNomeEscola.textContent = estadoUI.dados.escola.nome;
  el.relatorioNomeCaixa.textContent = `Relatório da Caixa: ${caixa.nome}`;
  el.relatorioDataGeracao.textContent = `Gerado em: ${formatarDataBR(obterDataHojeIso())}`;
  el.relatorioTotalEntradas.textContent = formatarDinheiro(resumo.entradasCentavos);
  el.relatorioTotalSaidas.textContent = formatarDinheiro(resumo.gastosCentavos);
  el.relatorioTotalSaldo.textContent = formatarDinheiro(resumo.saldoCentavos);

  el.relatorioCorpoTopicos.textContent = '';

  for (const top of caixa.topicos) {
    const bloco = document.createElement('div');
    bloco.className = 'folha-topico-bloco';

    const h3 = document.createElement('h3');
    h3.className = 'folha-topico-titulo';
    h3.textContent = `Tópico: ${top.nome}`;
    bloco.appendChild(h3);

    if (top.contaInfo || top.origemVerba) {
      const meta = document.createElement('p');
      meta.className = 'folha-topico-meta';
      meta.textContent = [top.contaInfo, top.origemVerba].filter(Boolean).join(' — ');
      bloco.appendChild(meta);
    }

    const movsTop = movsCaixa
      .filter((m) => m.topicoId === top.id)
      .sort((a, b) => (a.data || '').localeCompare(b.data || ''));

    if (movsTop.length === 0) {
      const pVazio = document.createElement('p');
      pVazio.textContent = 'Sem movimentações neste tópico.';
      bloco.appendChild(pVazio);
    } else {
      const table = document.createElement('table');
      table.className = 'folha-tabela';
      const thead = document.createElement('thead');
      const trHead = document.createElement('tr');
      ['Data', 'Tipo', 'Descrição', 'Valor (R$)'].forEach((t, idx) => {
        const th = document.createElement('th');
        th.textContent = t;
        if (idx === 3) th.style.textAlign = 'right';
        trHead.appendChild(th);
      });
      thead.appendChild(trHead);

      const tbody = document.createElement('tbody');
      for (const m of movsTop) {
        const tr = document.createElement('tr');
        const td1 = document.createElement('td'); td1.textContent = formatarDataBR(m.data);
        const td2 = document.createElement('td'); td2.textContent = m.tipo === 'entrada' ? 'Entrou' : 'Saiu';
        const td3 = document.createElement('td'); td3.textContent = m.descricao;
        const td4 = document.createElement('td');
        td4.style.textAlign = 'right';
        td4.textContent = `${m.tipo === 'entrada' ? '+ ' : '- '}${formatarDinheiro(m.valorCentavos)}`;
        tr.append(td1, td2, td3, td4);
        tbody.appendChild(tr);
      }

      table.append(thead, tbody);
      bloco.appendChild(table);
    }

    el.relatorioCorpoTopicos.appendChild(bloco);
  }

  window.print();
}

/* ==========================================================================
   EVENTOS
   ========================================================================== */
function configurarEventos() {
  // PIN
  document.querySelectorAll('.tecla-pin[data-digito]').forEach((btn) => {
    btn.addEventListener('click', () => digitarNumeroPin(btn.dataset.digito));
  });
  document.getElementById('btn-limpar-pin').addEventListener('click', () => {
    estadoUI.pinDigitado = '';
    atualizarBolinhasPin();
    el.erroPin.hidden = true;
  });
  document.getElementById('btn-apagar-pin').addEventListener('click', () => {
    estadoUI.pinDigitado = estadoUI.pinDigitado.slice(0, -1);
    atualizarBolinhasPin();
    el.erroPin.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (el.telaAcesso.hidden) return;
    if (/^[0-9]$/.test(e.key)) digitarNumeroPin(e.key);
    else if (e.key === 'Backspace') {
      estadoUI.pinDigitado = estadoUI.pinDigitado.slice(0, -1);
      atualizarBolinhasPin();
    }
  });

  // Topo
  el.btnAumentarLetra.addEventListener('click', () => {
    const novo = !document.body.classList.contains('letra-extra-grande');
    aplicarPreferenciaLetra(novo);
    salvarPreferenciaLetraMaior(novo);
  });

  el.btnSair.addEventListener('click', () => {
    abrirConfirmacao(
      'Sair do sistema?',
      'Na próxima vez o sistema vai pedir sua senha de 4 números novamente.',
      sairSistema
    );
  });

  // Limpar exemplos
  el.btnLimparExemplos.addEventListener('click', () => {
    abrirConfirmacao(
      'Limpar os exemplos e começar do zero?',
      'Isso apaga as caixas de demonstração e cria uma caixa limpa para você começar com seus dados reais.',
      () => {
        limparExemplosDemonstracao(estadoUI.dados);
        renderizarTelaCaixas();
        mostrarAviso('Pronto! Agora você pode renomear e criar suas próprias caixas.');
      }
    );
  });

  // Caixas
  el.btnNovaCaixa.addEventListener('click', abrirModalNovaCaixa);
  el.btnVoltarCaixas.addEventListener('click', irParaTelaCaixas);
  el.btnEditarCaixaAtual.addEventListener('click', () => {
    const caixa = obterCaixaAberta();
    if (caixa) abrirModalEditarCaixa(caixa);
  });
  el.btnWhatsappCaixa.addEventListener('click', compartilharCaixaWhatsApp);
  el.btnImprimirCaixa.addEventListener('click', imprimirCaixa);

  el.btnCancelarCaixa.addEventListener('click', () => { el.modalCaixa.hidden = true; });
  el.formCaixa.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      if (estadoUI.caixaEmEdicaoId) {
        editarCaixa(estadoUI.dados, estadoUI.caixaEmEdicaoId, {
          nome: el.inputCaixaNome.value,
          descricao: el.inputCaixaDesc.value,
        });
        mostrarAviso('Caixa atualizada com sucesso!');
      } else {
        const nova = criarCaixa(estadoUI.dados, {
          nome: el.inputCaixaNome.value,
          descricao: el.inputCaixaDesc.value,
        });
        mostrarAviso(`Caixa "${nova.nome}" criada!`);
      }
      el.modalCaixa.hidden = true;
      if (estadoUI.caixaAbertaId) renderizarTelaCaixaDetalhe();
      else renderizarTelaCaixas();
    } catch (err) {
      mostrarAviso(err.message, 'erro');
    }
  });

  el.btnExcluirCaixa.addEventListener('click', () => {
    const id = estadoUI.caixaEmEdicaoId;
    const caixa = estadoUI.dados.caixas.find((c) => c.id === id);
    if (!caixa) return;

    abrirConfirmacao(
      `Excluir a caixa "${caixa.nome}"?`,
      'Todos os tópicos e lançamentos dentro desta caixa serão apagados permanentemente.',
      async () => {
        const movsRemovidas = excluirCaixa(estadoUI.dados, id);
        for (const m of movsRemovidas) {
          if (m.anexoId) removerAnexo(m.anexoId).catch(() => {});
        }
        el.modalCaixa.hidden = true;
        irParaTelaCaixas();
        mostrarAviso('Caixa excluída.');
      }
    );
  });

  // Tópicos
  el.btnEditarTopicoAtual.addEventListener('click', () => {
    const caixa = obterCaixaAberta();
    const top = obterTopicoAtivo(caixa);
    if (top) abrirModalEditarTopico(top);
  });
  el.btnCancelarTopico.addEventListener('click', () => { el.modalTopico.hidden = true; });

  el.formTopico.addEventListener('submit', (e) => {
    e.preventDefault();
    const caixa = obterCaixaAberta();
    if (!caixa) return;

    try {
      const payload = {
        nome: el.inputTopicoNome.value,
        contaInfo: el.inputTopicoConta.value,
        origemVerba: el.inputTopicoOrigem.value,
        observacoes: el.inputTopicoObs.value,
      };

      if (estadoUI.topicoEmEdicaoId) {
        editarTopico(estadoUI.dados, caixa.id, estadoUI.topicoEmEdicaoId, payload);
        mostrarAviso('Tópico e informações salvos!');
      } else {
        const novo = criarTopico(estadoUI.dados, caixa.id, payload);
        estadoUI.topicoAtivoId = novo.id;
        estadoUI.abaDinheiroAtiva = 'extrato';
        mostrarAviso(`Tópico "${novo.nome}" criado!`);
      }
      el.modalTopico.hidden = true;
      renderizarTelaCaixaDetalhe();
    } catch (err) {
      mostrarAviso(err.message, 'erro');
    }
  });

  el.btnExcluirTopico.addEventListener('click', () => {
    const caixa = obterCaixaAberta();
    const top = caixa?.topicos.find((t) => t.id === estadoUI.topicoEmEdicaoId);
    if (!caixa || !top) return;

    abrirConfirmacao(
      `Excluir o tópico "${top.nome}"?`,
      'Todas as entradas e saídas deste tópico serão apagadas.',
      () => {
        try {
          const movsRemovidas = excluirTopico(estadoUI.dados, caixa.id, top.id);
          for (const m of movsRemovidas) {
            if (m.anexoId) removerAnexo(m.anexoId).catch(() => {});
          }
          estadoUI.topicoAtivoId = caixa.topicos[0]?.id || null;
          el.modalTopico.hidden = true;
          renderizarTelaCaixaDetalhe();
          mostrarAviso('Tópico excluído.');
        } catch (err) {
          mostrarAviso(err.message, 'erro');
        }
      }
    );
  });

  // Abas internas de dinheiro (Extrato | Colocar Dinheiro | Tirar Dinheiro)
  [el.abaBtnExtrato, el.abaBtnEntrada, el.abaBtnSaida].forEach((btn) => {
    btn.addEventListener('click', () => {
      const novaAba = btn.dataset.aba;
      if (novaAba !== 'extrato' && !estadoUI.movEmEdicaoId) {
        limparFormularioDinheiro();
      } else if (novaAba === 'extrato') {
        limparFormularioDinheiro();
      }
      estadoUI.abaDinheiroAtiva = novaAba;
      renderizarTelaCaixaDetalhe();
      if (novaAba !== 'extrato') {
        setTimeout(() => el.inputMovValor.focus(), 40);
      }
    });
  });

  el.inputMovValor.addEventListener('input', (e) => {
    e.target.value = formatarMascaraCentavos(e.target.value);
  });

  el.btnCancelarEdicaoMov.addEventListener('click', () => {
    limparFormularioDinheiro();
    estadoUI.abaDinheiroAtiva = 'extrato';
    renderizarTelaCaixaDetalhe();
  });

  // Fotos no formulário direto
  el.btnMovCamera.addEventListener('click', () => { el.inputMovCamera.value = ''; el.inputMovCamera.click(); });
  el.btnMovArquivo.addEventListener('click', () => { el.inputMovArquivo.value = ''; el.inputMovArquivo.click(); });

  const lidarArquivoMov = async (arquivo) => {
    if (!arquivo) return;
    try {
      mostrarAviso('Preparando foto...');
      estadoUI.anexoPendente = await processarArquivoNotinha(arquivo);
      renderizarPreviewAnexoMov();
      mostrarAviso('Comprovante pronto para salvar.');
    } catch (err) {
      mostrarAviso(err.message, 'erro');
    }
  };
  el.inputMovCamera.addEventListener('change', (e) => lidarArquivoMov(e.target.files?.[0]));
  el.inputMovArquivo.addEventListener('change', (e) => lidarArquivoMov(e.target.files?.[0]));
  el.btnMovZoom.addEventListener('click', () => {
    if (estadoUI.anexoPendente) abrirVisualizadorDeAnexo(estadoUI.anexoPendente);
  });
  el.btnMovRemoverFoto.addEventListener('click', () => {
    estadoUI.anexoPendente = null;
    renderizarPreviewAnexoMov();
  });

  // Salvar Entrada ou Saída
  el.formMovimentacao.addEventListener('submit', async (e) => {
    e.preventDefault();
    const caixa = obterCaixaAberta();
    const topico = obterTopicoAtivo(caixa);
    if (!caixa || !topico) return;

    const valorCentavos = textoParaCentavos(el.inputMovValor.value);
    if (!valorCentavos || valorCentavos <= 0) {
      mostrarAviso('Digite um valor em reais maior que zero.', 'erro');
      el.inputMovValor.focus();
      return;
    }

    if (!el.inputMovDescricao.value.trim()) {
      mostrarAviso('Escreva uma descrição curta antes de salvar.', 'erro');
      el.inputMovDescricao.focus();
      return;
    }

    let anexoId = null;
    let novoAnexoSalvo = null;

    if (estadoUI.anexoPendente) {
      if (estadoUI.movEmEdicaoId && estadoUI.anexoPendente.id && estadoUI.anexoPendente.id === estadoUI.anexoOriginalId) {
        anexoId = estadoUI.anexoOriginalId;
      } else {
        try {
          anexoId = `anexo-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
          await salvarAnexo(anexoId, estadoUI.anexoPendente);
          novoAnexoSalvo = anexoId;
        } catch (err) {
          mostrarAviso(err.message || 'Erro ao salvar foto.', 'erro');
          return;
        }
      }
    }

    try {
      const tipo = estadoUI.abaDinheiroAtiva === 'entrada' ? 'entrada' : 'gasto';
      if (estadoUI.movEmEdicaoId) {
        atualizarMovimentacao(estadoUI.dados, estadoUI.movEmEdicaoId, {
          tipo,
          valorCentavos,
          data: el.inputMovData.value,
          descricao: el.inputMovDescricao.value,
          anexoId,
        });
        if (estadoUI.anexoOriginalId && estadoUI.anexoOriginalId !== anexoId) {
          removerAnexo(estadoUI.anexoOriginalId).catch(() => {});
        }
        mostrarAviso('Correção salva com sucesso!');
      } else {
        adicionarMovimentacao(estadoUI.dados, {
          caixaId: caixa.id,
          topicoId: topico.id,
          tipo,
          valorCentavos,
          data: el.inputMovData.value,
          descricao: el.inputMovDescricao.value,
          anexoId,
        });
        mostrarAviso(tipo === 'entrada' ? 'Entrada de dinheiro salva!' : 'Saída de dinheiro salva!');
      }

      limparFormularioDinheiro();
      estadoUI.abaDinheiroAtiva = 'extrato';
      renderizarTelaCaixaDetalhe();
    } catch (err) {
      if (novoAnexoSalvo) removerAnexo(novoAnexoSalvo).catch(() => {});
      mostrarAviso(err.message, 'erro');
    }
  });

  // Anexo rápido direto no extrato
  el.inputAnexoRapido.addEventListener('change', async (e) => {
    const arquivo = e.target.files?.[0];
    const movId = estadoUI.movIdParaAnexoRapido;
    estadoUI.movIdParaAnexoRapido = null;
    if (!arquivo || !movId) return;

    try {
      mostrarAviso('Guardando foto...');
      const processado = await processarArquivoNotinha(arquivo);
      const anexoId = `anexo-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await salvarAnexo(anexoId, processado);
      vincularNotinhaNaMovimentacao(estadoUI.dados, movId, anexoId);
      renderizarTelaCaixaDetalhe();
      mostrarAviso('Foto da notinha anexada com sucesso!');
    } catch (err) {
      mostrarAviso(err.message || 'Erro ao anexar foto.', 'erro');
    }
  });

  // Config Escola e Backup
  el.btnConfigEscola.addEventListener('click', () => {
    el.inputConfigNomeEscola.value = estadoUI.dados.escola.nome;
    el.inputConfigNovoPin.value = '';
    el.inputConfigConfirmaPin.value = '';
    el.modalConfigEscola.hidden = false;
  });
  el.btnCancelarConfig.addEventListener('click', () => { el.modalConfigEscola.hidden = true; });

  el.formConfigEscola.addEventListener('submit', async (e) => {
    e.preventDefault();
    const novoPin = el.inputConfigNovoPin.value.trim();
    const confirma = el.inputConfigConfirmaPin.value.trim();
    if (novoPin || confirma) {
      if (!/^\d{4}$/.test(novoPin)) {
        mostrarAviso('A senha precisa ter 4 números.', 'erro');
        return;
      }
      if (novoPin !== confirma) {
        mostrarAviso('As duas senhas digitadas não são iguais.', 'erro');
        return;
      }
    }
    try {
      await atualizarConfiguracoesEscola(estadoUI.dados, {
        nomeEscola: el.inputConfigNomeEscola.value,
        novoPin: novoPin || null,
      });
      el.topoNomeEscola.textContent = estadoUI.dados.escola.nome;
      el.subtituloEscola.textContent = estadoUI.dados.escola.nome;
      atualizarDicaPinAcesso();
      el.modalConfigEscola.hidden = true;
      mostrarAviso('Alterações salvas com sucesso!');
    } catch (err) {
      mostrarAviso(err.message, 'erro');
    }
  });

  el.btnBaixarBackup.addEventListener('click', async () => {
    try {
      const r = await exportarBackupCompleto(estadoUI.dados);
      mostrarAviso(`Cópia salva (${r.totalCaixas} caixas, ${r.totalMovimentacoes} lançamentos e ${r.totalFotos} fotos).`);
    } catch {
      mostrarAviso('Erro ao gerar cópia de segurança.', 'erro');
    }
  });

  el.btnRestaurarBackup.addEventListener('click', () => {
    el.inputArquivoBackup.value = '';
    el.inputArquivoBackup.click();
  });

  el.inputArquivoBackup.addEventListener('change', (e) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    abrirConfirmacao(
      'Recuperar Cópia de Segurança?',
      'Os dados atuais serão substituídos pelos dados do arquivo escolhido.',
      async () => {
        try {
          const res = await lerEValidarArquivoBackup(arquivo);
          estadoUI.dados = res.dados;
          salvarEstadoEscola(estadoUI.dados);
          el.modalConfigEscola.hidden = true;
          irParaTelaCaixas();
          mostrarAviso('Cópia de segurança recuperada com sucesso!');
        } catch (err) {
          mostrarAviso(err.message, 'erro');
        }
      }
    );
  });

  // Visualizador Zoom
  el.btnFecharNotinha.addEventListener('click', () => { el.modalVisualizarNotinha.hidden = true; });
  const aplicarZoom = () => {
    const img = el.areaImagemNotinha.querySelector('img');
    if (img) img.style.width = `${estadoUI.zoomAtualPercentual}%`;
  };
  el.btnZoomMais.addEventListener('click', () => { estadoUI.zoomAtualPercentual = Math.min(300, estadoUI.zoomAtualPercentual + 40); aplicarZoom(); });
  el.btnZoomMenos.addEventListener('click', () => { estadoUI.zoomAtualPercentual = Math.max(60, estadoUI.zoomAtualPercentual - 40); aplicarZoom(); });
  el.btnZoomNormal.addEventListener('click', () => { estadoUI.zoomAtualPercentual = 100; aplicarZoom(); });

  // Confirmação
  el.btnConfirmacaoNao.addEventListener('click', () => {
    el.modalConfirmacao.hidden = true;
    estadoUI.acaoConfirmacaoPendente = null;
  });
  el.btnConfirmacaoSim.addEventListener('click', () => {
    const acao = estadoUI.acaoConfirmacaoPendente;
    el.modalConfirmacao.hidden = true;
    estadoUI.acaoConfirmacaoPendente = null;
    if (typeof acao === 'function') acao();
  });
}

async function iniciar() {
  estadoUI.dados = await carregarEstadoEscola();
  el.subtituloEscola.textContent = estadoUI.dados.escola.nome;
  atualizarDicaPinAcesso();
  aplicarPreferenciaLetra(obterPreferenciaLetraMaior());
  configurarEventos();

  if (obterSessaoLembrada()) {
    abrirSistema();
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

iniciar();
