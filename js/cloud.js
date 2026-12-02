/**
 * Módulo de Cópia de Segurança (Backup/Restauração) para a estrutura de Caixas e Tópicos (v2).
 * Exporta e restaura todas as caixas, tópicos, contas/informações, movimentações e fotos das notinhas.
 */

import { listarTodosAnexos, salvarAnexo } from './attachments.js';

const VERSAO_BACKUP = 2;

export function validarPacoteBackup(pacote) {
  if (!pacote || typeof pacote !== 'object') {
    return { valido: false, erro: 'Arquivo de cópia de segurança inválido.' };
  }

  if (pacote.sistema !== 'CaixaEscolarFacil' || pacote.versao !== VERSAO_BACKUP) {
    return {
      valido: false,
      erro: 'Este arquivo não é uma cópia de segurança compatível do Caixa Escolar Fácil.',
    };
  }

  const dados = pacote.dados;
  if (
    !dados ||
    typeof dados !== 'object' ||
    !dados.escola ||
    typeof dados.escola.nome !== 'string' ||
    typeof dados.escola.pinHash !== 'string' ||
    !Array.isArray(dados.caixas) ||
    !Array.isArray(dados.movimentacoes)
  ) {
    return {
      valido: false,
      erro: 'Os dados dentro desta cópia de segurança estão incompletos.',
    };
  }

  if (pacote.anexos !== undefined && !Array.isArray(pacote.anexos)) {
    return { valido: false, erro: 'Lista de fotos da cópia de segurança inválida.' };
  }

  return { valido: true, erro: null };
}

export async function exportarBackupCompleto(estadoDados) {
  let anexos = [];
  try {
    anexos = await listarTodosAnexos();
  } catch {
    anexos = [];
  }

  const pacote = {
    sistema: 'CaixaEscolarFacil',
    versao: VERSAO_BACKUP,
    geradoEm: new Date().toISOString(),
    dados: estadoDados,
    anexos,
  };

  const json = JSON.stringify(pacote, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const hoje = new Date();
  const dataNome = `${String(hoje.getDate()).padStart(2, '0')}-${String(
    hoje.getMonth() + 1
  ).padStart(2, '0')}-${hoje.getFullYear()}`;

  const link = document.createElement('a');
  link.href = url;
  link.download = `Copia_Caixa_Escolar_${dataNome}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    totalCaixas: estadoDados.caixas.length,
    totalMovimentacoes: estadoDados.movimentacoes.length,
    totalFotos: anexos.length,
  };
}

export async function lerEValidarArquivoBackup(arquivo) {
  if (!arquivo) {
    throw new Error('Nenhum arquivo de cópia de segurança foi selecionado.');
  }

  if (arquivo.size > 50 * 1024 * 1024) {
    throw new Error('Este arquivo é grande demais (máximo 50 MB).');
  }

  const texto = await arquivo.text();
  let pacote;
  try {
    pacote = JSON.parse(texto);
  } catch {
    throw new Error('Não foi possível ler este arquivo. Escolha um arquivo .json válido.');
  }

  const validacao = validarPacoteBackup(pacote);
  if (!validacao.valido) {
    throw new Error(validacao.erro);
  }

  if (Array.isArray(pacote.anexos)) {
    for (const anexo of pacote.anexos) {
      if (anexo && typeof anexo.id === 'string' && typeof anexo.dataUrl === 'string') {
        await salvarAnexo(anexo.id, anexo);
      }
    }
  }

  return {
    dados: pacote.dados,
    totalFotosRestauradas: Array.isArray(pacote.anexos) ? pacote.anexos.length : 0,
  };
}
