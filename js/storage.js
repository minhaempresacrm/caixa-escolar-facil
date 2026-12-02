/**
 * Camada de Dados — Caixa Escolar Fácil (Estrutura v2: Caixas -> Tópicos -> Entradas/Saídas)
 * - Cada Caixa tem um nome editável e agrupa Tópicos.
 * - Cada Tópico guarda informações de conta/origem da verba e recebe movimentações (entra/sai dinheiro).
 * - Valores sempre em centavos inteiros para evitar erros decimais.
 */

import { gerarHashPin, limparTexto } from './security.js';

const CHAVE_DADOS = 'cef_caixas_topicos_v2';
const CHAVE_SESSAO_LEMBRAR = 'cef_sessao_lembrar_v1';
const CHAVE_PREF_LETRA = 'cef_letra_extra_grande_v1';

function dataDiasAtras(dias) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function criarDadosDemonstracao() {
  const caixas = [
    {
      id: 'caixa-pdde',
      nome: 'PDDE e Recursos Federais',
      descricao: 'Verbas federais recebidas direto na conta da escola',
      topicos: [
        {
          id: 'top-pdde-basico',
          nome: 'PDDE Básico',
          contaInfo: 'Banco do Brasil • Ag. 1234-5 • Conta 45.678-9',
          origemVerba: 'Repasse Semestral FNDE',
          observacoes: 'Usar para material de expediente, papelaria e manutenção básica.',
        },
        {
          id: 'top-pdde-qualidade',
          nome: 'PDDE Qualidade',
          contaInfo: 'Banco do Brasil • Ag. 1234-5 • Conta 45.680-0',
          origemVerba: 'Repasse Anual FNDE',
          observacoes: 'Reservado para livros, jogos educativos e projetos pedagógicos.',
        },
      ],
    },
    {
      id: 'caixa-merenda',
      nome: 'Merenda Escolar',
      descricao: 'Controle exclusivo das verbas de alimentação dos alunos',
      topicos: [
        {
          id: 'top-merenda-mensal',
          nome: 'Verba Mensal Merenda',
          contaInfo: 'Caixa Econômica • Ag. 0412 • Conta 00123-4',
          origemVerba: 'Secretaria de Educação (PNAE)',
          observacoes: 'Compras semanais de hortifruti, carnes e mantimentos.',
        },
      ],
    },
    {
      id: 'caixa-apm',
      nome: 'Caixa Escolar / Manutenção',
      descricao: 'Pequenos reparos, contas do dia a dia e arrecadações da APM',
      topicos: [
        {
          id: 'top-reparos',
          nome: 'Pequenos Reparos',
          contaInfo: 'Banco do Brasil • Conta APM 98.765-1',
          origemVerba: 'Verba de Manutenção + APM',
          observacoes: 'Consertos hidráulicos, elétricos, chaves e lâmpadas.',
        },
      ],
    },
  ];

  const movimentacoes = [
    {
      id: 'mov-ex-1',
      caixaId: 'caixa-pdde',
      topicoId: 'top-pdde-basico',
      tipo: 'entrada',
      valorCentavos: 1200000,
      data: dataDiasAtras(10),
      descricao: 'Repasse 1ª parcela PDDE Básico',
      temNotinha: false,
      anexoId: null,
    },
    {
      id: 'mov-ex-2',
      caixaId: 'caixa-pdde',
      topicoId: 'top-pdde-basico',
      tipo: 'gasto',
      valorCentavos: 84590,
      data: dataDiasAtras(5),
      descricao: 'Compra de 20 caixas de papel sulfite A4 e cartolinas',
      temNotinha: false,
      anexoId: null,
    },
    {
      id: 'mov-ex-3',
      caixaId: 'caixa-pdde',
      topicoId: 'top-pdde-qualidade',
      tipo: 'entrada',
      valorCentavos: 350000,
      data: dataDiasAtras(9),
      descricao: 'Crédito PDDE Qualidade — Sala de Leitura',
      temNotinha: false,
      anexoId: null,
    },
    {
      id: 'mov-ex-4',
      caixaId: 'caixa-merenda',
      topicoId: 'top-merenda-mensal',
      tipo: 'entrada',
      valorCentavos: 450000,
      data: dataDiasAtras(8),
      descricao: 'Repasse mensal da alimentação escolar',
      temNotinha: false,
      anexoId: null,
    },
    {
      id: 'mov-ex-5',
      caixaId: 'caixa-merenda',
      topicoId: 'top-merenda-mensal',
      tipo: 'gasto',
      valorCentavos: 132050,
      data: dataDiasAtras(3),
      descricao: 'Frutas, legumes e verduras frescas da semana',
      temNotinha: false,
      anexoId: null,
    },
    {
      id: 'mov-ex-6',
      caixaId: 'caixa-apm',
      topicoId: 'top-reparos',
      tipo: 'entrada',
      valorCentavos: 250000,
      data: dataDiasAtras(7),
      descricao: 'Saldo inicial reservado para manutenção',
      temNotinha: false,
      anexoId: null,
    },
    {
      id: 'mov-ex-7',
      caixaId: 'caixa-apm',
      topicoId: 'top-reparos',
      tipo: 'gasto',
      valorCentavos: 38000,
      data: dataDiasAtras(1),
      descricao: 'Troca de 4 torneiras do pátio e conserto de vazamento',
      temNotinha: false,
      anexoId: null,
    },
  ];

  return { caixas, movimentacoes };
}

export async function carregarEstadoEscola() {
  try {
    if (typeof localStorage !== 'undefined') {
      const salvo = localStorage.getItem(CHAVE_DADOS);
      if (salvo) {
        const dados = JSON.parse(salvo);
        if (dados && Array.isArray(dados.caixas) && Array.isArray(dados.movimentacoes)) {
          if (dados.escola && dados.escola.nome === 'E.M. Prof. Maria Helena') {
            dados.escola.nome = 'CE COMPOSITOR LUIZ CARLOS DA VILA';
            salvarEstadoEscola(dados);
          }
          return dados;
        }
      }
    }
  } catch {
    // Recria estado limpo caso haja erro de leitura
  }

  const pinHashPadrao = await gerarHashPin('1234');
  const demo = criarDadosDemonstracao();
  const estadoInicial = {
    escola: {
      nome: 'CE COMPOSITOR LUIZ CARLOS DA VILA',
      pinHash: pinHashPadrao,
      usandoPinPadrao: true,
    },
    modoDemonstracao: true,
    caixas: demo.caixas,
    movimentacoes: demo.movimentacoes,
  };

  salvarEstadoEscola(estadoInicial);
  return estadoInicial;
}

export function salvarEstadoEscola(estado) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(estado));
  }
}

/* ==========================================================================
   OPERAÇÕES DE CAIXAS
   ========================================================================== */
export function criarCaixa(estado, { nome, descricao = '' }) {
  const nomeLimpo = limparTexto(nome, 50);
  if (!nomeLimpo) {
    throw new Error('Digite um nome para a caixa.');
  }

  const novaCaixa = {
    id: `caixa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    nome: nomeLimpo,
    descricao: limparTexto(descricao, 120),
    topicos: [
      {
        id: `top-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        nome: 'Tópico Principal',
        contaInfo: '',
        origemVerba: '',
        observacoes: '',
      },
    ],
  };

  estado.caixas.push(novaCaixa);
  salvarEstadoEscola(estado);
  return novaCaixa;
}

export function editarCaixa(estado, caixaId, { nome, descricao = '' }) {
  const caixa = estado.caixas.find((c) => c.id === caixaId);
  if (!caixa) throw new Error('Caixa não encontrada.');

  const nomeLimpo = limparTexto(nome, 50);
  if (!nomeLimpo) throw new Error('Digite um nome válido para a caixa.');

  caixa.nome = nomeLimpo;
  caixa.descricao = limparTexto(descricao, 120);
  salvarEstadoEscola(estado);
  return caixa;
}

export function excluirCaixa(estado, caixaId) {
  const indice = estado.caixas.findIndex((c) => c.id === caixaId);
  if (indice === -1) return [];

  estado.caixas.splice(indice, 1);
  const removidas = estado.movimentacoes.filter((m) => m.caixaId === caixaId);
  estado.movimentacoes = estado.movimentacoes.filter((m) => m.caixaId !== caixaId);
  salvarEstadoEscola(estado);
  return removidas;
}

/* ==========================================================================
   OPERAÇÕES DE TÓPICOS DENTRO DA CAIXA
   ========================================================================== */
export function criarTopico(estado, caixaId, { nome, contaInfo = '', origemVerba = '', observacoes = '' }) {
  const caixa = estado.caixas.find((c) => c.id === caixaId);
  if (!caixa) throw new Error('Caixa não encontrada.');

  const nomeLimpo = limparTexto(nome, 50);
  if (!nomeLimpo) throw new Error('Digite um nome para o tópico.');

  const novoTopico = {
    id: `top-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    nome: nomeLimpo,
    contaInfo: limparTexto(contaInfo, 120),
    origemVerba: limparTexto(origemVerba, 120),
    observacoes: limparTexto(observacoes, 260),
  };

  caixa.topicos.push(novoTopico);
  salvarEstadoEscola(estado);
  return novoTopico;
}

export function editarTopico(estado, caixaId, topicoId, { nome, contaInfo = '', origemVerba = '', observacoes = '' }) {
  const caixa = estado.caixas.find((c) => c.id === caixaId);
  if (!caixa) throw new Error('Caixa não encontrada.');

  const topico = caixa.topicos.find((t) => t.id === topicoId);
  if (!topico) throw new Error('Tópico não encontrado.');

  const nomeLimpo = limparTexto(nome, 50);
  if (!nomeLimpo) throw new Error('Digite um nome para o tópico.');

  topico.nome = nomeLimpo;
  topico.contaInfo = limparTexto(contaInfo, 120);
  topico.origemVerba = limparTexto(origemVerba, 120);
  topico.observacoes = limparTexto(observacoes, 260);
  salvarEstadoEscola(estado);
  return topico;
}

export function excluirTopico(estado, caixaId, topicoId) {
  const caixa = estado.caixas.find((c) => c.id === caixaId);
  if (!caixa) throw new Error('Caixa não encontrada.');
  if (caixa.topicos.length <= 1) {
    throw new Error('A caixa precisa manter pelo menos 1 tópico dentro dela.');
  }

  const indice = caixa.topicos.findIndex((t) => t.id === topicoId);
  if (indice === -1) return [];

  caixa.topicos.splice(indice, 1);
  const removidas = estado.movimentacoes.filter((m) => m.topicoId === topicoId);
  estado.movimentacoes = estado.movimentacoes.filter((m) => m.topicoId !== topicoId);
  salvarEstadoEscola(estado);
  return removidas;
}

/* ==========================================================================
   OPERAÇÕES DE DINHEIRO (ENTRA / SAI DENTRO DO TÓPICO)
   ========================================================================== */
export function adicionarMovimentacao(estado, dados) {
  const caixa = estado.caixas.find((c) => c.id === dados.caixaId);
  if (!caixa) throw new Error('Caixa não encontrada.');

  const topico = caixa.topicos.find((t) => t.id === dados.topicoId);
  if (!topico) throw new Error('Escolha um tópico dentro da caixa.');

  const tipo = dados.tipo === 'entrada' ? 'entrada' : 'gasto';
  const valorCentavos = Number(dados.valorCentavos);
  if (!Number.isInteger(valorCentavos) || valorCentavos <= 0) {
    throw new Error('Digite um valor em reais maior que zero.');
  }

  const descricao = limparTexto(dados.descricao, 160);
  if (!descricao) {
    throw new Error('Escreva uma descrição curta para este valor.');
  }

  const data = typeof dados.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dados.data)
    ? dados.data
    : new Date().toISOString().slice(0, 10);

  const novaMov = {
    id: `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    caixaId: caixa.id,
    topicoId: topico.id,
    tipo,
    valorCentavos,
    data,
    descricao,
    temNotinha: Boolean(dados.anexoId),
    anexoId: dados.anexoId || null,
  };

  estado.movimentacoes.push(novaMov);
  salvarEstadoEscola(estado);
  return novaMov;
}

export function atualizarMovimentacao(estado, movId, dados) {
  const mov = estado.movimentacoes.find((m) => m.id === movId);
  if (!mov) throw new Error('Lançamento não encontrado.');

  const valorCentavos = Number(dados.valorCentavos);
  if (!Number.isInteger(valorCentavos) || valorCentavos <= 0) {
    throw new Error('Digite um valor em reais maior que zero.');
  }

  const descricao = limparTexto(dados.descricao, 160);
  if (!descricao) throw new Error('Escreva uma descrição curta.');

  mov.tipo = dados.tipo === 'entrada' ? 'entrada' : 'gasto';
  mov.valorCentavos = valorCentavos;
  mov.descricao = descricao;
  if (typeof dados.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dados.data)) {
    mov.data = dados.data;
  }
  if (dados.anexoId !== undefined) {
    mov.anexoId = dados.anexoId;
    mov.temNotinha = Boolean(dados.anexoId);
  }

  salvarEstadoEscola(estado);
  return mov;
}

export function vincularNotinhaNaMovimentacao(estado, movId, anexoId) {
  const mov = estado.movimentacoes.find((m) => m.id === movId);
  if (!mov) throw new Error('Lançamento não encontrado.');
  mov.anexoId = anexoId;
  mov.temNotinha = Boolean(anexoId);
  salvarEstadoEscola(estado);
  return mov;
}

export function removerMovimentacao(estado, movId) {
  const indice = estado.movimentacoes.findIndex((m) => m.id === movId);
  if (indice === -1) return null;
  const [removida] = estado.movimentacoes.splice(indice, 1);
  salvarEstadoEscola(estado);
  return removida;
}

/* ==========================================================================
   CONFIGURAÇÕES E PREFERÊNCIAS
   ========================================================================== */
export function limparExemplosDemonstracao(estado) {
  estado.caixas = [
    {
      id: `caixa-${Date.now()}`,
      nome: 'Minha Primeira Caixa',
      descricao: 'Clique em Editar para colocar o nome que desejar',
      topicos: [
        {
          id: `top-${Date.now() + 1}`,
          nome: 'Verba Principal',
          contaInfo: '',
          origemVerba: '',
          observacoes: '',
        },
      ],
    },
  ];
  estado.movimentacoes = [];
  estado.modoDemonstracao = false;
  salvarEstadoEscola(estado);
}

export async function atualizarConfiguracoesEscola(estado, { nomeEscola, novoPin }) {
  const nomeLimpo = limparTexto(nomeEscola, 80);
  if (!nomeLimpo) {
    throw new Error('Digite o nome da escola.');
  }

  estado.escola.nome = nomeLimpo;

  if (novoPin) {
    if (!/^\d{4}$/.test(novoPin)) {
      throw new Error('A nova senha precisa ter exatamente 4 números.');
    }
    estado.escola.pinHash = await gerarHashPin(novoPin);
    estado.escola.usandoPinPadrao = false;
  }

  salvarEstadoEscola(estado);
  return estado.escola;
}

export function obterSessaoLembrada() {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(CHAVE_SESSAO_LEMBRAR) === 'sim';
}

export function definirSessaoLembrada(lembrar) {
  if (typeof localStorage === 'undefined') return;
  if (lembrar) {
    localStorage.setItem(CHAVE_SESSAO_LEMBRAR, 'sim');
  } else {
    localStorage.removeItem(CHAVE_SESSAO_LEMBRAR);
  }
}

export function obterPreferenciaLetraMaior() {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(CHAVE_PREF_LETRA) === 'sim';
}

export function salvarPreferenciaLetraMaior(ativa) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(CHAVE_PREF_LETRA, ativa ? 'sim' : 'nao');
}
