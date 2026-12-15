import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  PauseCircle,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { ModalConfirmacao } from '../componentes/comuns/ModalConfirmacao';
import { ModalCadastroHospede } from '../componentes/hospedes/ModalCadastroHospede';
import { useHotel } from '../contextos/ContextoHotel';
import { Hospede } from '../tipos';
import { formatarCpf, formatarMoeda, formatarTelefone } from '../utilitarios/formatadores';

const getVal = (obj: any, campoMin: string, campoCamel: string): any => {
  if (!obj) return undefined;
  return obj[campoMin] !== undefined ? obj[campoMin] : obj[campoCamel];
};

const ITENS_POR_PAGINA = 10;

interface ResumoHospede {
  totalEstadias: number;
  totalCredito: number;
  primeiraReservaCredito: any | null;
}

export const PaginaHospedes: React.FC = () => {
  const { hospedes, cadastrarHospede, editarHospede, excluirHospede, reservas, navegarPara } = useHotel();

  const [busca, setBusca] = useState<string>('');
  const [paginaAtual, setPaginaAtual] = useState<number>(1);
  const [modalNovoAberto, setModalNovoAberto] = useState<boolean>(false);
  const [hospedeEdicao, setHospedeEdicao] = useState<Hospede | null>(null);
  const [hospedeExcluir, setHospedeExcluir] = useState<Hospede | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Pré-calcula estadias e créditos por hospedeid em uma única passada O(N)
  const estatisticasPorHospedeMap = useMemo(() => {
    const mapa = new Map<number, ResumoHospede>();

    for (const r of (reservas || []) as any[]) {
      const hId = Number(getVal(r, 'hospedeid', 'hospedeId') || 0);
      if (!hId) continue;

      const atual = mapa.get(hId) || {
        totalEstadias: 0,
        totalCredito: 0,
        primeiraReservaCredito: null,
      };

      atual.totalEstadias += 1;

      const status = String(getVal(r, 'statusreserva', 'statusReserva') || '').toUpperCase();
      if (status === 'CREDITO') {
        atual.totalCredito += Number(getVal(r, 'valorpago', 'valorPago') || 0);
        if (!atual.primeiraReservaCredito) {
          atual.primeiraReservaCredito = r;
        }
      }

      mapa.set(hId, atual);
    }

    return mapa;
  }, [reservas]);

  const hospedesFiltrados = useMemo(() => {
    if (!busca.trim()) return hospedes || [];
    const termo = busca.toLowerCase().trim();
    const termoNumeros = busca.replace(/\D/g, '');

    return (hospedes || []).filter((h: any) => {
      const nome = String(getVal(h, 'nomecompleto', 'nomeCompleto') || '').toLowerCase();
      const cpf = String(getVal(h, 'cpf', 'cpf') || '');
      const tel = String(getVal(h, 'telefone', 'telefone') || '');
      const cidade = String(getVal(h, 'cidade', 'cidade') || '').toLowerCase();

      const bateCpf =
        cpf.includes(termo) || (termoNumeros.length > 0 && cpf.replace(/\D/g, '').includes(termoNumeros));
      const bateTel =
        tel.includes(termo) || (termoNumeros.length > 0 && tel.replace(/\D/g, '').includes(termoNumeros));

      return nome.includes(termo) || bateCpf || bateTel || cidade.includes(termo);
    });
  }, [hospedes, busca]);

  const totalPaginas = Math.max(1, Math.ceil(hospedesFiltrados.length / ITENS_POR_PAGINA));

  useEffect(() => {
    if (paginaAtual > totalPaginas) {
      setPaginaAtual(totalPaginas);
    }
  }, [totalPaginas, paginaAtual]);

  const indiceInicial = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const hospedesPaginados = useMemo(() => {
    return hospedesFiltrados.slice(indiceInicial, indiceInicial + ITENS_POR_PAGINA);
  }, [hospedesFiltrados, indiceInicial]);

  const handleAbrirWhatsApp = (h: any) => {
    const tel = getVal(h, 'whatsapp', 'whatsapp') || getVal(h, 'telefone', 'telefone') || '';
    const numLimpo = String(tel).replace(/\D/g, '');
    if (!numLimpo) return;
    const nome = getVal(h, 'nomecompleto', 'nomeCompleto') || 'Cliente';
    const saudacao = `Olá ${nome}! Tudo bem? Entramos em contato a respeito do seu cadastro no Hotel Fazenda Anew.`;
    const url = `https://wa.me/55${numLimpo}?text=${encodeURIComponent(saudacao)}`;
    window.open(url, '_blank');
  };

  const handleAbrirCriacao = () => {
    setHospedeEdicao(null);
    setModalNovoAberto(true);
  };

  const handleAbrirEdicao = (h: Hospede) => {
    setHospedeEdicao(h);
    setModalNovoAberto(true);
  };

  const handleRemarcarReserva = (hospede: any, reservaCredito?: any) => {
    const nome = getVal(hospede, 'nomecompleto', 'nomeCompleto');
    const hId = getVal(hospede, 'hospedeid', 'hospedeId');
    const vPago = reservaCredito ? Number(getVal(reservaCredito, 'valorpago', 'valorPago') || 0) : 0;

    if (typeof window !== 'undefined') {
      sessionStorage.setItem(
        'fnrh_reserva_preenchimento',
        JSON.stringify({
          nomecompleto: nome,
          hospedeid: hId,
          valorpago: vPago,
        })
      );
    }
    navegarPara('mapa-reservas');
  };

  const handleSalvarHospede = async (
    dados: Omit<Hospede, 'hospedeid' | 'datainclusao' | 'dataoperacao' | 'ativo'>,
    hospedeId?: number | string
  ) => {
    const nome = dados.nomecompleto;
    if (hospedeId) {
      await editarHospede(hospedeId, dados);
      setFeedback(`Cadastro de ${nome} atualizado com sucesso.`);
    } else {
      await cadastrarHospede(dados);
      setFeedback(`Hóspede ${nome} cadastrado com sucesso.`);
    }
    setModalNovoAberto(false);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleConfirmarExclusao = async () => {
    if (hospedeExcluir) {
      const hId = getVal(hospedeExcluir, 'hospedeid', 'hospedeId');
      const ok = await excluirHospede(hId);
      if (ok) {
        setFeedback('Hóspede removido com sucesso.');
      } else {
        setFeedback('Não é possível excluir hóspede com reservas ativas.');
      }
      setHospedeExcluir(null);
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-['Manrope'] text-xl font-bold text-[#191c1d]">
              Gestão de Hóspedes
            </h1>
            <span className="text-xs font-bold text-[#053d1e] bg-[#e6f4ea] px-2.5 py-0.5 rounded-full border border-[#b8f0c2]">
              {hospedes.length} Cadastrados
            </span>
          </div>
          <p className="text-xs text-[#717971] mt-1">
            Cadastro de hóspedes titulares, preferências, restrições e controle de estadias.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAbrirCriacao}
          className="px-4 py-2 text-xs font-bold bg-[#053d1e] hover:bg-[#1d502f] text-white rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Hóspede</span>
        </button>
      </div>

      {feedback && (
        <div className="bg-[#b8f0c2] text-[#00210d] px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2 border border-[#92c89d]">
          <CheckCircle2 className="w-4 h-4 text-[#053d1e]" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Busca */}
      <div className="bg-white border border-[#c1c9bf] rounded-xl p-3 shadow-xs flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#717971] absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar hóspede por nome, CPF, telefone ou cidade..."
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPaginaAtual(1);
            }}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#f8f9fa] border border-[#c1c9bf] rounded-lg focus:outline-none focus:border-[#053d1e]"
          />
        </div>
      </div>

      {/* Tabela de Hóspedes */}
      <div className="bg-white border border-[#c1c9bf] rounded-2xl shadow-xs overflow-hidden">
        {hospedesPaginados.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-800 font-['Manrope']">
              Nenhum hóspede encontrado
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {busca
                ? 'Tente ajustar os termos pesquisados.'
                : 'Clique no botão acima para cadastrar o primeiro hóspede.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Hóspede Titular</th>
                  <th className="py-3 px-4">Contato / WhatsApp</th>
                  <th className="py-3 px-4">Localização</th>
                  <th className="py-3 px-4">Estadias / Crédito</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {hospedesPaginados.map((h: any) => {
                  const hId = Number(getVal(h, 'hospedeid', 'hospedeId'));
                  const nome = getVal(h, 'nomecompleto', 'nomeCompleto');
                  const cpf = getVal(h, 'cpf', 'cpf');
                  const tel = getVal(h, 'telefone', 'telefone');
                  const email = getVal(h, 'email', 'email');
                  const cidade = getVal(h, 'cidade', 'cidade');
                  const estado = getVal(h, 'estado', 'estado');
                  const alergias = getVal(h, 'alergias_restricoes', 'alergiasRestricoes');
                  const observacoes = getVal(h, 'observacoes', 'observacoes');

                  const resumo = estatisticasPorHospedeMap.get(hId) || {
                    totalEstadias: 0,
                    totalCredito: 0,
                    primeiraReservaCredito: null,
                  };

                  return (
                    <tr key={hId} className="hover:bg-slate-50/70 transition-colors group">
                      {/* ID */}
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-800 font-mono">#{hId}</span>
                      </td>

                      {/* Hóspede */}
                      <td className="py-3 px-4">
                        <div>
                          <span className="font-bold text-slate-900 block">{nome}</span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {cpf ? formatarCpf(cpf) : 'CPF não informado'}
                          </span>
                          {alergias && (
                            <span
                              className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-medium inline-block mt-1 max-w-xs truncate"
                              title={`Restrições Alimentares: ${alergias}`}
                            >
                              ⚠️ {alergias}
                            </span>
                          )}
                          {observacoes && (
                            <span
                              className="text-[10px] text-slate-500 italic block mt-0.5 truncate max-w-xs"
                              title={observacoes}
                            >
                              Obs: {observacoes}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contato */}
                      <td className="py-3 px-4">
                        {tel ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-slate-700">{formatarTelefone(tel)}</span>
                            <button
                              type="button"
                              onClick={() => handleAbrirWhatsApp(h)}
                              title="Abrir no WhatsApp com mensagem pronta"
                              className="p-1 rounded-md bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white transition-colors cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">--</span>
                        )}
                        {email && <span className="text-[11px] text-slate-400 block">{email}</span>}
                      </td>

                      {/* Localização */}
                      <td className="py-3 px-4">
                        {cidade ? (
                          <span className="font-medium text-slate-800 block">
                            {cidade} - {estado || 'MS'}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Não informada</span>
                        )}
                      </td>

                      {/* Estadias e Crédito Ativo */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#e6f4ea] text-[#137333] border border-[#b8f0c2] inline-block">
                            {resumo.totalEstadias} estadia{resumo.totalEstadias !== 1 ? 's' : ''}
                          </span>

                          {resumo.totalCredito > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1">
                                <PauseCircle className="w-3 h-3 text-amber-700 shrink-0" />
                                <span>Crédito Ativo: {formatarMoeda(resumo.totalCredito)}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemarcarReserva(h, resumo.primeiraReservaCredito)}
                                title="Remarcar reserva utilizando o crédito ativo do hóspede"
                                className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#053d1e] text-white hover:bg-[#1d502f] transition-all cursor-pointer shadow-2xs flex items-center gap-1"
                              >
                                <CalendarDays className="w-3 h-3 text-amber-300" />
                                <span>Remarcar Reserva</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Ações */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleAbrirEdicao(h)}
                            title="Editar Cadastro"
                            className="p-1.5 text-[#414941] hover:text-[#053d1e] hover:bg-[#e1e3e4] rounded transition-colors text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setHospedeExcluir(h)}
                            title="Excluir Cadastro"
                            className="p-1.5 text-[#ba1a1a] hover:bg-[#ffdad6] rounded transition-colors text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Excluir</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginação */}
        {totalPaginas > 1 && (
          <div className="bg-slate-50 border-t border-slate-200 px-4 py-3 flex items-center justify-between text-xs text-slate-600">
            <span>
              Mostrando página <strong>{paginaAtual}</strong> de <strong>{totalPaginas}</strong>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPaginaAtual((p) => Math.max(1, p - 1))}
                disabled={paginaAtual === 1}
                className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPaginaAtual((p) => Math.min(totalPaginas, p + 1))}
                disabled={paginaAtual === totalPaginas}
                className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Cadastro / Edição */}
      <ModalCadastroHospede
        aberto={modalNovoAberto}
        hospedeEdicao={hospedeEdicao}
        onFechar={() => setModalNovoAberto(false)}
        onSalvar={handleSalvarHospede}
      />

      {/* Modal Confirmação de Exclusão */}
      <ModalConfirmacao
        aberto={Boolean(hospedeExcluir)}
        titulo="Excluir Hóspede"
        mensagem={`Tem certeza de que deseja excluir o cadastro de "${getVal(
          hospedeExcluir,
          'nomecompleto',
          'nomeCompleto'
        )}"?`}
        tipo="perigo"
        textoConfirmar="Sim, Excluir"
        onCancelar={() => setHospedeExcluir(null)}
        onConfirmar={handleConfirmarExclusao}
      />
    </div>
  );
};