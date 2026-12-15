import {
  ArrowRight,
  Bed,
  CalendarCheck,
  CalendarX,
  CheckCircle2,
  Clock,
  PlusCircle,
  Search,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { CardQuarto } from '../componentes/quartos/CardQuarto';
import { ModalDetalhesQuarto } from '../componentes/quartos/ModalDetalhesQuarto';
import { ModalNovaReserva } from '../componentes/reservas/ModalNovaReserva';
import { useHotel } from '../contextos/ContextoHotel';
import { Quarto, Reserva, StatusQuarto } from '../tipos';
import { calcularStatusQuarto } from '../utilitarios/calculoSituacaoQuarto';

type QuartoEnriquecido = Quarto & {
  statusCalculado: string;
  reservaAtiva: Reserva | null;
  proximaReserva: Reserva | null;
};

const getVal = (obj: any, campoMin: string, campoCamel: string): any => {
  if (!obj) return undefined;
  return obj[campoMin] !== undefined ? obj[campoMin] : obj[campoCamel];
};

const extrairDataIso = (valor: any): string => {
  if (!valor) return '';
  return String(valor).slice(0, 10);
};

export const PaginaDashboard: React.FC = () => {
  const {
    quartos,
    reservas,
    hospedes,
    navegarPara,
    realizarCheckin,
    realizarCheckout,
  } = useHotel();

  const [quartoSelecionado, setQuartoSelecionado] = useState<Quarto | null>(null);
  const [modalDetalhesAberto, setModalDetalhesAberto] = useState(false);
  const [modalNovaReservaAberto, setModalNovaReservaAberto] = useState(false);
  const [quartoParaReserva, setQuartoParaReserva] = useState<Quarto | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<string>('TODOS');
  const [feedbackAcao, setFeedbackAcao] = useState<string | null>(null);

  const [dataConsulta, setDataConsulta] = useState<string>(() => {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  });

  // Mapas O(1) para evitar varredura linear repetida
  const hospedesMap = useMemo(() => {
    const map = new Map<number, any>();
    (hospedes || []).forEach((h: any) => {
      map.set(Number(getVal(h, 'hospedeid', 'hospedeId')), h);
    });
    return map;
  }, [hospedes]);

  const quartosMap = useMemo(() => {
    const map = new Map<number, any>();
    (quartos || []).forEach((q: any) => {
      map.set(Number(getVal(q, 'quartoid', 'quartoId')), q);
    });
    return map;
  }, [quartos]);

  // Normalização O(N) usando Map em vez de .find()
  const reservasNormalizadas = useMemo(() => {
    return (reservas || []).map((r: any) => {
      const hospedeId = Number(getVal(r, 'hospedeid', 'hospedeId'));
      const quartoId = Number(getVal(r, 'quartoid', 'quartoId'));

      const nomeDireto = getVal(r, 'hospedenome', 'hospedeNome');
      const numDireto = getVal(r, 'quartonumero', 'quartoNumero');

      const nomeHospede =
        (nomeDireto && nomeDireto !== 'Hóspede não encontrado' ? nomeDireto : '') ||
        hospedesMap.get(hospedeId)?.nomecompleto ||
        `Hóspede #${hospedeId}`;

      const quartoObj = numDireto && numDireto !== 'N/A' ? null : quartosMap.get(quartoId);
      const numQuarto =
        (numDireto && numDireto !== 'N/A' ? numDireto : '') ||
        quartoObj?.numero ||
        quartoObj?.codigoidentificador ||
        '';

      return {
        ...r,
        reservaid: Number(getVal(r, 'reservaid', 'reservaId')),
        quartoid: quartoId,
        hospedeid: hospedeId,
        codigo: getVal(r, 'codigo', 'codigo') || '',
        dataentrada: extrairDataIso(getVal(r, 'dataentrada', 'dataEntrada')),
        datasaida: extrairDataIso(getVal(r, 'datasaida', 'dataSaida')),
        statusreserva: getVal(r, 'statusreserva', 'statusReserva') || '',
        adultos: Number(getVal(r, 'adultos', 'adultos') || 0),
        criancas: Number(getVal(r, 'criancas', 'criancas') || 0),
        hospedenome: nomeHospede,
        quartonumero: numQuarto,
      };
    });
  }, [reservas, hospedesMap, quartosMap]);

  // Agrupa reservas ativas por quarto em uma única passada O(N)
  const reservasAtivasPorQuarto = useMemo(() => {
    const map = new Map<number, any[]>();
    for (const r of reservasNormalizadas) {
      if (r.statusreserva === 'CANCELADA' || r.statusreserva === 'CONCLUIDA') continue;
      const lista = map.get(r.quartoid);
      if (lista) lista.push(r);
      else map.set(r.quartoid, [r]);
    }
    return map;
  }, [reservasNormalizadas]);

  const quartosFisicos = useMemo(() => {
    return (quartos || []).filter((q: any) => {
      const cod = String(q.codigoidentificador || q.codigoIdentificador || '').toUpperCase();
      const num = String(q.numero || '').toUpperCase();
      const cat = String(q.categoria || '').toUpperCase();
      return cod !== 'DAY_USE' && num !== 'DU' && num !== 'DAY USE' && cat !== 'DAY USE';
    });
  }, [quartos]);

  const quartosEnriquecidos: QuartoEnriquecido[] = useMemo(() => {
    if (!quartosFisicos.length) return [];
    const dataAlvo = new Date(`${dataConsulta}T12:00:00`);

    return quartosFisicos.map((quarto: any) => {
      const qStatus = (quarto.status || '').toUpperCase();
      const qId = Number(getVal(quarto, 'quartoid', 'quartoId'));

      if (qStatus === 'MANUTENCAO') {
        return {
          ...quarto,
          quartoid: qId,
          statusCalculado: 'MANUTENCAO' as StatusQuarto,
          reservaAtiva: null,
          proximaReserva: null,
        };
      }

      const reservasDoQuarto = reservasAtivasPorQuarto.get(qId) || [];
      const { status, reservaAtiva, proximaReserva } = calcularStatusQuarto(
        reservasDoQuarto,
        dataAlvo,
        quarto.status
      );

      return {
        ...quarto,
        quartoid: qId,
        statusCalculado: status,
        reservaAtiva,
        proximaReserva,
      };
    });
  }, [quartosFisicos, reservasAtivasPorQuarto, dataConsulta]);

  // Calcula todas as contagens de status em uma única passada
  const metricas = useMemo(() => {
    const total = quartosEnriquecidos.length;
    let ocupados = 0;
    let reservados = 0;
    let aguardando = 0;
    let disponiveis = 0;
    let manutencao = 0;
    let aLimpar = 0;
    let emLimpeza = 0;

    for (const q of quartosEnriquecidos) {
      switch (q.statusCalculado) {
        case 'OCUPADO': ocupados++; break;
        case 'RESERVADO': reservados++; break;
        case 'AGUARDANDO_CHECKIN': aguardando++; break;
        case 'DISPONIVEL': disponiveis++; break;
        case 'MANUTENCAO': manutencao++; break;
        case 'A_LIMPAR': aLimpar++; break;
        case 'EM_LIMPEZA': emLimpeza++; break;
      }
    }

    return {
      total,
      ocupados,
      reservados,
      aguardando,
      disponiveis,
      manutencao,
      aLimpar,
      emLimpeza,
      taxaOcupacao: total > 0 ? Math.round((ocupados / total) * 100) : 0,
      taxaDisponiveis: total > 0 ? Math.round((disponiveis / total) * 100) : 0,
    };
  }, [quartosEnriquecidos]);

  const checkinsHoje = useMemo(() => {
    return reservasNormalizadas.filter((r: any) => {
      const statusValido = r.statusreserva === 'PRE_RESERVA' || r.statusreserva === 'RESERVADO';
      return statusValido && r.dataentrada <= dataConsulta;
    });
  }, [reservasNormalizadas, dataConsulta]);

  const checkoutsHoje = useMemo(() => {
    return reservasNormalizadas.filter((r: any) => {
      return r.statusreserva === 'HOSPEDADO' && r.datasaida === dataConsulta;
    });
  }, [reservasNormalizadas, dataConsulta]);

  const hospedesPresentes = useMemo(() => {
    return reservasNormalizadas
      .filter((r: any) => r.statusreserva === 'HOSPEDADO')
      .reduce((acc: number, curr: any) => acc + (curr.adultos || 0) + (curr.criancas || 0), 0);
  }, [reservasNormalizadas]);

  const quartosFiltrados = useMemo(() => {
    if (filtroStatus === 'TODOS') return quartosEnriquecidos;
    return quartosEnriquecidos.filter((q) => q.statusCalculado === filtroStatus);
  }, [quartosEnriquecidos, filtroStatus]);

  const handleNovaReservaParaQuarto = (quarto: Quarto) => {
    setQuartoParaReserva(quarto);
    setModalNovaReservaAberto(true);
  };

  const handleCheckinRapido = async (reservaId: number) => {
    const res = await realizarCheckin(reservaId);
    setFeedbackAcao(res.mensagem);
    setTimeout(() => setFeedbackAcao(null), 3000);
  };

  const handleCheckoutRapido = async (reservaId: number) => {
    const res = await realizarCheckout(reservaId);
    setFeedbackAcao(res.mensagem);
    setTimeout(() => setFeedbackAcao(null), 3000);
  };

  const formatarDataParaInput = (data: string) => {
    if (!data) return '';
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
  };

  const formatarDataSemFuso = (data: string): string => {
    if (!data) return '';
    if (data.includes('/')) return data;
    const [ano, mes, dia] = data.split('-');
    if (ano && mes && dia) return `${dia}/${mes}/${ano}`;
    return data;
  };

  return (
    <div className="space-y-6 p-4 max-w-7xl mx-auto">
      {feedbackAcao && (
        <div className="bg-[#b8f0c2] text-[#00210d] px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2 border border-[#92c89d] shadow-xs">
          <CheckCircle2 className="w-5 h-5 text-[#053d1e] shrink-0" />
          <span>{feedbackAcao}</span>
        </div>
      )}

      {/* 1. SEÇÃO DE CARDS DE MÉTRICAS OPERACIONAIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e5e7eb] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-1">
              <p className="font-['Inter'] text-xs font-semibold text-[#6b7280]">Ocupação</p>
              <span className="p-1.5 bg-[#f0fdf4] text-[#166534] rounded-lg">
                <Bed className="w-4 h-4" />
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className="font-['Manrope'] text-3xl font-extrabold text-[#111827]">{metricas.taxaOcupacao}%</h3>
            </div>
            <p className="text-xs text-[#6b7280] mt-1 font-medium">
              {metricas.ocupados} de {metricas.total} Ocupados
            </p>
          </div>
          <div className="mt-4">
            <div className="w-full bg-[#f3f4f6] h-2 rounded-full overflow-hidden">
              <div
                className="bg-[#245437] h-full rounded-full transition-all duration-500"
                style={{ width: `${metricas.taxaOcupacao}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#e5e7eb] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-1">
              <p className="font-['Inter'] text-xs font-semibold text-[#6b7280]">Check-ins</p>
              <span className="p-1.5 bg-[#fef3c7] text-[#92400e] rounded-lg">
                <CalendarCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className="font-['Manrope'] text-3xl font-extrabold text-[#111827]">{checkinsHoje.length}</h3>
            </div>
            <p className="text-xs text-[#6b7280] mt-1 font-medium">Previstos</p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#f3f4f6]">
            <button
              onClick={() => navegarPara('checkin')}
              className="text-xs font-semibold text-[#245437] hover:underline flex items-center gap-1 cursor-pointer"
            >
              Ver <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#e5e7eb] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-1">
              <p className="font-['Inter'] text-xs font-semibold text-[#6b7280]">Check-outs</p>
              <span className="p-1.5 bg-[#fee2e2] text-[#991b1b] rounded-lg">
                <CalendarX className="w-4 h-4" />
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className="font-['Manrope'] text-3xl font-extrabold text-[#111827]">{checkoutsHoje.length}</h3>
            </div>
            <p className="text-xs text-[#6b7280] mt-1 font-medium">Previstos</p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#f3f4f6]">
            <button
              onClick={() => navegarPara('checkout')}
              className="text-xs font-semibold text-[#245437] hover:underline flex items-center gap-1 cursor-pointer"
            >
              Ver <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#e5e7eb] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-1">
              <p className="font-['Inter'] text-xs font-semibold text-[#6b7280]">Disponíveis</p>
              <span className="p-1.5 bg-[#f0fdf4] text-[#166534] rounded-lg">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className="font-['Manrope'] text-3xl font-extrabold text-[#111827]">{metricas.disponiveis}</h3>
            </div>
            <p className="text-xs text-[#6b7280] mt-1 font-medium">Livres</p>
          </div>
          <div className="mt-4 pt-3 border-t border-[#f3f4f6] flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#166534] bg-[#dcfce7] px-2 py-0.5 rounded-full">
              {metricas.taxaDisponiveis}%
            </span>
            <span className="text-xs text-[#6b7280]">{hospedesPresentes} hóspedes</span>
          </div>
        </div>
      </div>

      {/* CAMPO DE DATA PARA CONSULTA */}
      <div className="bg-white border border-[#e5e7eb] rounded-2xl p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-[#245437]" />
            <label className="text-sm font-semibold text-gray-700">
              Consultar disponibilidade para:
            </label>
          </div>
          <div className="relative flex-1 max-w-xs">
            <input
              type="date"
              value={dataConsulta}
              onChange={(e) => setDataConsulta(e.target.value)}
              className="w-full pl-4 pr-10 py-2 border border-[#e5e7eb] rounded-lg text-sm focus:outline-none focus:border-[#245437]"
            />
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
          <div className="text-xs text-gray-500">
            Data selecionada:{' '}
            <span className="font-semibold text-[#245437]">
              {formatarDataSemFuso(dataConsulta)}
            </span>
          </div>
        </div>
      </div>

      {/* 2. MAPA OPERACIONAL DOS QUARTOS */}
      <div className="bg-white border border-[#e5e7eb] rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-5 border-b border-[#f3f4f6]">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-['Manrope'] text-xl font-bold text-[#111827]">Status dos Quartos</h2>
              <span className="text-xs font-bold text-[#245437] bg-[#f0fdf4] px-2.5 py-0.5 rounded-full border border-[#bbf7d0]">
                {metricas.total} Quartos
              </span>
            </div>
            <p className="text-xs text-[#6b7280] mt-1">
              Consulta: {formatarDataParaInput(dataConsulta)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                onClick={() => setFiltroStatus('TODOS')}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                  filtroStatus === 'TODOS'
                    ? 'bg-[#245437] text-white shadow-xs'
                    : 'bg-[#f3f4f6] text-[#4b5563] hover:bg-[#e5e7eb]'
                }`}
              >
                Todos ({metricas.total})
              </button>
              {metricas.aLimpar > 0 && (
                <button
                  onClick={() => setFiltroStatus('A_LIMPAR')}
                  className={`px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                    filtroStatus === 'A_LIMPAR'
                      ? 'bg-[#d97706] text-white shadow-xs'
                      : 'bg-[#fff3dc] text-[#b45309] hover:bg-[#fde68a]'
                  }`}
                >
                  A Limpar ({metricas.aLimpar})
                </button>
              )}
              {metricas.emLimpeza > 0 && (
                <button
                  onClick={() => setFiltroStatus('EM_LIMPEZA')}
                  className={`px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                    filtroStatus === 'EM_LIMPEZA'
                      ? 'bg-[#0284c7] text-white shadow-xs'
                      : 'bg-[#e0f2fe] text-[#0369a1] hover:bg-[#bae6fd]'
                  }`}
                >
                  Em Limpeza ({metricas.emLimpeza})
                </button>
              )}
              <button
                onClick={() => setFiltroStatus('DISPONIVEL')}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                  filtroStatus === 'DISPONIVEL'
                    ? 'bg-[#166534] text-white shadow-xs'
                    : 'bg-[#dcfce7] text-[#166534] hover:bg-[#bbf7d0]'
                }`}
              >
                Disponíveis ({metricas.disponiveis})
              </button>
              <button
                onClick={() => setFiltroStatus('OCUPADO')}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                  filtroStatus === 'OCUPADO'
                    ? 'bg-[#dc2626] text-white shadow-xs'
                    : 'bg-[#fee2e2] text-[#991b1b] hover:bg-[#fecaca]'
                }`}
              >
                Ocupados ({metricas.ocupados})
              </button>
              <button
                onClick={() => setFiltroStatus('AGUARDANDO_CHECKIN')}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                  filtroStatus === 'AGUARDANDO_CHECKIN'
                    ? 'bg-[#d97706] text-white shadow-xs'
                    : 'bg-[#fef3c7] text-[#92400e] hover:bg-[#fde68a]'
                }`}
              >
                Aguardando ({metricas.aguardando})
              </button>
              {metricas.reservados > 0 && (
                <button
                  onClick={() => setFiltroStatus('RESERVADO')}
                  className={`px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                    filtroStatus === 'RESERVADO'
                      ? 'bg-[#2563eb] text-white shadow-xs'
                      : 'bg-[#dbeafe] text-[#1e40af] hover:bg-[#bfdbfe]'
                  }`}
                >
                  Reservados ({metricas.reservados})
                </button>
              )}
              {metricas.manutencao > 0 && (
                <button
                  onClick={() => setFiltroStatus('MANUTENCAO')}
                  className={`px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                    filtroStatus === 'MANUTENCAO'
                      ? 'bg-[#4b5563] text-white shadow-xs'
                      : 'bg-[#e5e7eb] text-[#374151] hover:bg-[#d1d5db]'
                  }`}
                >
                  Manutenção ({metricas.manutencao})
                </button>
              )}
            </div>

            <button
              onClick={() => navegarPara('mapa-reservas')}
              className="flex items-center gap-1.5 bg-[#245437] hover:bg-[#1b432b] text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer ml-auto sm:ml-2"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Nova Reserva</span>
            </button>
          </div>
        </div>

        {/* Grade de Quartos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {quartosFiltrados.length === 0 ? (
            <div className="col-span-full text-center py-12 text-gray-500">
              <Bed className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>Nenhum quarto encontrado com este filtro.</p>
            </div>
          ) : (
            quartosFiltrados.map((quarto) => (
              <CardQuarto
                key={quarto.quartoid}
                quarto={quarto}
              />
            ))
          )}
        </div>
      </div>

      {/* 3. ATIVIDADES DO DIA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#e5e7eb] rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-[#f3f4f6]">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#d97706]" />
              <h3 className="font-['Manrope'] text-base font-bold text-[#111827]">
                Check-ins ({checkinsHoje.length})
              </h3>
            </div>
            <button
              onClick={() => navegarPara('checkin')}
              className="text-xs font-bold text-[#245437] hover:underline flex items-center gap-1 cursor-pointer"
            >
              Ver todos <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-3 space-y-3 flex-1 overflow-y-auto max-h-80">
            {checkinsHoje.length === 0 ? (
              <p className="text-xs text-[#6b7280] text-center py-6">Nenhum check-in para esta data.</p>
            ) : (
              checkinsHoje.slice(0, 2).map((res: any) => (
                <div
                  key={res.reservaid}
                  className="p-3.5 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#245437] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-['Manrope'] font-bold text-sm text-[#111827]">{res.hospedenome}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#f0fdf4] text-[#166534]">
                        {res.codigo}
                      </span>
                    </div>
                    <p className="text-xs text-[#4b5563] mt-0.5">
                      Quarto {res.quartonumero} • {res.adultos} Ad / {res.criancas} Cri
                    </p>
                  </div>
                  <button
                    onClick={() => handleCheckinRapido(res.reservaid)}
                    className="shrink-0 px-3 py-1.5 text-xs font-bold bg-[#245437] hover:bg-[#1b432b] text-white rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Check-in
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-[#e5e7eb] rounded-2xl p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-[#f3f4f6]">
            <div className="flex items-center gap-2">
              <CalendarX className="w-5 h-5 text-[#dc2626]" />
              <h3 className="font-['Manrope'] text-base font-bold text-[#111827]">
                Check-outs ({checkoutsHoje.length})
              </h3>
            </div>
            <button
              onClick={() => navegarPara('checkout')}
              className="text-xs font-bold text-[#245437] hover:underline flex items-center gap-1 cursor-pointer"
            >
              Ver todos <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-3 space-y-3 flex-1 overflow-y-auto max-h-80">
            {checkoutsHoje.length === 0 ? (
              <p className="text-xs text-[#6b7280] text-center py-6">Nenhum check-out para esta data.</p>
            ) : (
              checkoutsHoje.slice(0, 2).map((res: any) => (
                <div
                  key={res.reservaid}
                  className="p-3.5 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#dc2626] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-['Manrope'] font-bold text-sm text-[#111827]">{res.hospedenome}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#fee2e2] text-[#991b1b]">
                        {res.codigo}
                      </span>
                    </div>
                    <p className="text-xs text-[#4b5563] mt-0.5">Quarto {res.quartonumero}</p>
                  </div>
                  <button
                    onClick={() => handleCheckoutRapido(res.reservaid)}
                    className="shrink-0 px-3 py-1.5 text-xs font-bold bg-[#dc2626] hover:bg-[#b91c1c] text-white rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    Check-out
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modais */}
      <ModalDetalhesQuarto
        quarto={quartoSelecionado}
        aberto={modalDetalhesAberto}
        onFechar={() => {
          setModalDetalhesAberto(false);
          setQuartoSelecionado(null);
        }}
        onNovaReservaParaQuarto={handleNovaReservaParaQuarto}
      />

      <ModalNovaReserva
        aberto={modalNovaReservaAberto}
        onFechar={() => {
          setModalNovaReservaAberto(false);
          setQuartoParaReserva(null);
        }}
        quartoPreSelecionado={quartoParaReserva}
      />
    </div>
  );
};