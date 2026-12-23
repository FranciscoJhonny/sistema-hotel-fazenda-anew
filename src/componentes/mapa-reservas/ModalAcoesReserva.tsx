import {
  AlertTriangle,
  Ban,
  Bed,
  Calculator,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  LoaderCircle,
  LogIn,
  LogOut,
  Minus,
  PauseCircle,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useHotel } from '../../contextos/ContextoHotel';
import { pagamentoService, reservaService } from '../../servicos/api';
import { FormaPagamento, Pacote, Reserva, StatusPagamento } from '../../tipos';
import {
  aplicarMascaraMoeda,
  calcularIdadeNumerica,
  desformatarMoeda,
  formatarData,
  formatarMoeda,
} from '../../utilitarios/formatadores';

const getVal = (obj: any, campoMin: string, campoCamel: string): any => {
  if (!obj) return undefined;
  return obj[campoMin] !== undefined ? obj[campoMin] : obj[campoCamel];
};

const formatarDataParaApi = (dataStr: string): string => {
  if (!dataStr) return '';
  const limpa = String(dataStr).slice(0, 10);
  return `${limpa}T12:00:00Z`;
};

const formatarDataLocalIso = (data: Date): string => {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
};

const extrairIdadesDasObservacoes = (obs: string, qtdCriancas: number): number[] => {
  if (!obs || qtdCriancas <= 0) return [];
  const regex = /(\d+)\s*anos?/gi;
  const idadesEncontradas: number[] = [];
  let match;

  while ((match = regex.exec(obs)) !== null) {
    const idade = parseInt(match[1], 10);
    if (idade >= 0 && idade <= 11) {
      idadesEncontradas.push(idade);
    }
  }

  return idadesEncontradas.slice(0, qtdCriancas);
};

interface NovoAcompanhanteTemp {
  tempId: string;
  nomecompleto: string;
  documento: string;
  datanascimento: string;
  categoria: 'ADULTO' | 'MEIA' | 'GRATIS';
}

interface ModalAcoesReservaProps {
  aberto: boolean;
  reserva: Reserva | null;
  onFechar: () => void;
  onAbrirTrocaQuarto: (reserva: Reserva) => void;
  onSucesso?: (mensagem: string) => void;
}

export const ModalAcoesReserva: React.FC<ModalAcoesReservaProps> = ({
  aberto,
  reserva,
  onFechar,
  onAbrirTrocaQuarto,
  onSucesso,
}) => {
  const {
    suspenderReservaComCredito,
    cancelarReserva,
    realizarCheckin,
    navegarPara,
    recarregarDados,
    atualizarStatusQuarto,
    quartos,
    reservas,
    pacotes,
  } = useHotel();

  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [detalhesErroModal, setDetalhesErroModal] = useState<string | null>(null);
  const [erroCopiado, setErroCopiado] = useState(false);

  const [confirmandoSuspencao, setConfirmandoSuspencao] = useState(false);
  const [motivoSuspencao, setMotivoSuspencao] = useState('');

  const [registrandoPagamento, setRegistrandoPagamento] = useState(false);
  const [valorNovoPagamento, setValorNovoPagamento] = useState<string>('');
  const [formaNovoPagamento, setFormaNovoPagamento] = useState<string>('PIX');
  const [obsNovoPagamento, setObsNovoPagamento] = useState<string>('');

  const [remarcandoDatas, setRemarcandoDatas] = useState(false);
  const [novaDataEntrada, setNovaDataEntrada] = useState('');
  const [novaDataSaida, setNovaDataSaida] = useState('');
  const [novoQuartoId, setNovoQuartoId] = useState<number>(0);
  const [novoAdultos, setNovoAdultos] = useState<number>(1);
  const [novoCriancas, setNovoCriancas] = useState<number>(0);
  const [novasIdadesCriancas, setNovasIdadesCriancas] = useState<number[]>([]);
  const [novoPacoteId, setNovoPacoteId] = useState<string>('');
  const [novoValorTotal, setNovoValorTotal] = useState<number>(0);
  const [novoValorTotalTexto, setNovoValorTotalTexto] = useState<string>('R$ 0,00');
  const [novoValorTotalCustomizado, setNovoValorTotalCustomizado] = useState<boolean>(false);
  const [novasObservacoes, setNovasObservacoes] = useState<string>('');

  const [pagamentoComplementarRemarcacao, setPagamentoComplementarRemarcacao] = useState<string>('');
  const [formaComplementarRemarcacao, setFormaComplementarRemarcacao] = useState<string>('PIX');

  const [titularCortesia, setTitularCortesia] = useState<boolean>(false);
  const [acompanhantes, setAcompanhantes] = useState<any[]>([]);
  const [carregandoAcomp, setCarregandoAcomp] = useState(false);
  const [acompanhantesRemovidos, setAcompanhantesRemovidos] = useState<any[]>([]);
  const [novosAcompanhantes, setNovosAcompanhantes] = useState<NovoAcompanhanteTemp[]>([]);
  const [exibindoFormNovoAcomp, setExibindoFormNovoAcomp] = useState(false);
  const [nomeNovoAcomp, setNomeNovoAcomp] = useState('');
  const [docNovoAcomp, setDocNovoAcomp] = useState('');
  const [nascNovoAcomp, setNascNovoAcomp] = useState('');
  const [catNovoAcomp, setCatNovoAcomp] = useState<'ADULTO' | 'MEIA' | 'GRATIS'>('ADULTO');

  const ehDayUse = useMemo(() => {
    if (!reserva) return false;
    const tipo = String(getVal(reserva, 'tipoatendimento', 'tipoAtendimento') || '').toUpperCase();
    const codQ = String(getVal(reserva, 'quartocodigo', 'quartoCodigo') || '').toUpperCase();
    const numQ = String(getVal(reserva, 'quartonumero', 'quartoNumero') || '').toUpperCase();
    return tipo === 'DAY_USE' || codQ === 'DAY_USE' || numQ === 'DU';
  }, [reserva]);

  const codigoQuartoVisual = useMemo(() => {
    if (!reserva) return 'S/N';
    if (ehDayUse) return 'DAY_USE';

    const qId = Number(getVal(reserva, 'quartoid', 'quartoId') || 0);
    const quartoObj = (quartos || []).find((q: any) => Number(getVal(q, 'quartoid', 'quartoId')) === qId);

    return (
      getVal(quartoObj, 'codigoidentificador', 'codigoIdentificador') ||
      getVal(reserva, 'quartocodigo', 'quartoCodigo') ||
      getVal(reserva, 'codigoidentificador', 'codigoIdentificador') ||
      getVal(quartoObj, 'numero', 'numero') ||
      getVal(reserva, 'quartonumero', 'quartoNumero') ||
      'S/N'
    );
  }, [reserva, quartos, ehDayUse]);

  const quartosFisicos = useMemo(() => {
    return (quartos || [])
      .filter((q: any) => {
        const cod = String(getVal(q, 'codigoidentificador', 'codigoIdentificador') || '').toUpperCase();
        const num = String(getVal(q, 'numero', 'numero') || '').toUpperCase();
        const cat = String(getVal(q, 'categoria', 'categoria') || '').toUpperCase();
        const ativo = getVal(q, 'ativo', 'ativo') !== false;
        return ativo && cod !== 'DAY_USE' && num !== 'DU' && num !== 'DAY USE' && cat !== 'DAY USE';
      })
      .sort((a: any, b: any) => {
        const codA = String(getVal(a, 'codigoidentificador', 'codigoIdentificador') || getVal(a, 'numero', 'numero') || '');
        const codB = String(getVal(b, 'codigoidentificador', 'codigoIdentificador') || getVal(b, 'numero', 'numero') || '');
        return codA.localeCompare(codB);
      });
  }, [quartos]);

  const quartosDisponiveis = useMemo(() => {
    if (ehDayUse) return [];
    if (!novaDataEntrada || !novaDataSaida) {
      return quartosFisicos;
    }

    const resAtualId = Number(getVal(reserva, 'reservaid', 'reservaId'));

    return quartosFisicos.filter((quarto: any) => {
      const qId = Number(getVal(quarto, 'quartoid', 'quartoId'));

      const temConflito = (reservas || []).some((r: any) => {
        const rId = Number(getVal(r, 'reservaid', 'reservaId'));
        if (rId === resAtualId) return false;

        const rStatus = String(getVal(r, 'statusreserva', 'statusReserva') || '').toUpperCase();
        if (rStatus === 'CANCELADA' || rStatus === 'CREDITO') return false;

        const rQuarto = Number(getVal(r, 'quartoid', 'quartoId'));
        if (rQuarto !== qId) return false;

        const rEntrada = String(getVal(r, 'dataentrada', 'dataEntrada') || '').slice(0, 10);
        const rSaida = String(getVal(r, 'datasaida', 'dataSaida') || '').slice(0, 10);
        if (!rEntrada || !rSaida) return false;

        return rEntrada < novaDataSaida && rSaida > novaDataEntrada;
      });

      return !temConflito;
    });
  }, [quartosFisicos, reservas, novaDataEntrada, novaDataSaida, reserva, ehDayUse]);

  useEffect(() => {
    if (!ehDayUse && remarcandoDatas && novoQuartoId && quartosDisponiveis.length > 0) {
      const continuaDisponivel = quartosDisponiveis.some(
        (q: any) => Number(getVal(q, 'quartoid', 'quartoId')) === novoQuartoId
      );
      if (!continuaDisponivel) {
        setNovoQuartoId(0);
      }
    }
  }, [quartosDisponiveis, novoQuartoId, remarcandoDatas, ehDayUse]);

  const pacotesAtivos = useMemo(() => {
    return (pacotes || []).filter((p: any) => getVal(p, 'ativo', 'ativo') !== false);
  }, [pacotes]);

  const calcularDias = (dIni: string, dFim: string): number => {
    if (!dIni || !dFim) return ehDayUse ? 1 : 2;
    if (dIni === dFim || ehDayUse) return 1;
    const d1 = new Date(dIni.includes('T') ? dIni : `${dIni}T12:00:00`);
    const d2 = new Date(dFim.includes('T') ? dFim : `${dFim}T12:00:00`);
    const diffTime = d2.getTime() - d1.getTime();
    const pernoites = Math.round(diffTime / (1000 * 60 * 60 * 24));
    return pernoites > 0 ? pernoites + 1 : 1;
  };

  const sugerirPacotePorDias = (dias: number): Pacote | null => {
    if (dias === 1 || ehDayUse) {
      return (
        pacotesAtivos.find(
          (p: any) =>
            String(getVal(p, 'tipopacote', 'tipoPacote') || '').toUpperCase() === 'DAY_USE' ||
            Number(getVal(p, 'quantidadedias', 'quantidadeDias')) === 1 ||
            (p.nome || '').toLowerCase().includes('day use')
        ) || null
      );
    }
    if (dias === 2) {
      return (
        pacotesAtivos.find(
          (p: any) =>
            Number(getVal(p, 'quantidadedias', 'quantidadeDias')) === 2 ||
            ((p.nome || '').toLowerCase().includes('final de semana') &&
              !(p.nome || '').toLowerCase().includes('estendido'))
        ) || null
      );
    }
    if (dias === 3) {
      return (
        pacotesAtivos.find(
          (p: any) =>
            Number(getVal(p, 'quantidadedias', 'quantidadeDias')) === 3 ||
            (p.nome || '').toLowerCase().includes('estendido')
        ) || null
      );
    }
    if (dias === 4) {
      return (
        pacotesAtivos.find(
          (p: any) =>
            Number(getVal(p, 'quantidadedias', 'quantidadeDias')) === 4 ||
            (p.nome || '').toLowerCase().includes('feriado')
        ) || null
      );
    }
    return pacotesAtivos.find((p: any) => Number(getVal(p, 'quantidadedias', 'quantidadeDias')) === dias) || null;
  };

  const obterValorPorPessoa = (
    pacoteIdAlvo: string,
    dEntrada: string,
    dSaida: string
  ): { pacote: Pacote | null; valorPorPessoa: number; nomePacote: string } => {
    const dias = calcularDias(dEntrada, dSaida);
    let pct: Pacote | null = null;

    if (pacoteIdAlvo) {
      pct = pacotesAtivos.find((p: any) => String(getVal(p, 'pacoteid', 'pacoteId')) === String(pacoteIdAlvo)) || null;
    }
    if (!pct) {
      pct = sugerirPacotePorDias(dias);
    }

    let val = 0;
    let nome = pct?.nome || '';

    if (pct?.valor && Number(pct.valor) > 0) {
      val = Number(pct.valor);
    } else if (dias === 1 || ehDayUse) {
      val = 200;
      nome = nome || 'Day Use (1 dia)';
    } else if (dias === 2) {
      val = 550;
      nome = nome || 'Final de Semana (2 dias)';
    } else if (dias === 3) {
      val = 750;
      nome = nome || 'Final de Semana Estendido (3 dias)';
    } else if (dias === 4) {
      val = 950;
      nome = nome || 'Feriado Prolongado (4 dias)';
    } else {
      val = 950 + (dias - 4) * 200;
      nome = nome || `${dias} Dias`;
    }

    return { pacote: pct, valorPorPessoa: val, nomePacote: nome };
  };

  const calcularTotalFormula = (
    adultos: number,
    criancas: number,
    valorBase: number,
    idades: number[] = []
  ): number => {
    const valAdultos = adultos * valorBase;
    let valCriancas = 0;
    for (let i = 0; i < criancas; i++) {
      const idade = idades[i] ?? 6;
      if (idade > 5) {
        valCriancas += valorBase * 0.5;
      }
    }
    return valAdultos + valCriancas;
  };

  const recalcularTotal = (
    ad: number,
    cr: number,
    pctId: string,
    dEntrada: string,
    dSaida: string,
    idades: number[]
  ) => {
    const { valorPorPessoa } = obterValorPorPessoa(pctId, dEntrada, dSaida);
    const total = calcularTotalFormula(ad, cr, valorPorPessoa, idades);
    setNovoValorTotal(total);
    setNovoValorTotalTexto(aplicarMascaraMoeda(total));
    setNovoValorTotalCustomizado(false);
  };

  useEffect(() => {
    if (aberto && reserva) {
      setConfirmandoSuspencao(false);
      setMotivoSuspencao('');
      setRegistrandoPagamento(false);
      setValorNovoPagamento('');
      setFormaNovoPagamento('PIX');
      setObsNovoPagamento('');
      setRemarcandoDatas(false);
      setPagamentoComplementarRemarcacao('');
      setFormaComplementarRemarcacao('PIX');
      setExibindoFormNovoAcomp(false);
      setNovosAcompanhantes([]);
      setAcompanhantesRemovidos([]);
      setErro(null);
      setDetalhesErroModal(null);
      setCarregando(false);

      const dEntrada = String(getVal(reserva, 'dataentrada', 'dataEntrada') || '').slice(0, 10);
      const dSaida = String(getVal(reserva, 'datasaida', 'dataSaida') || dEntrada).slice(0, 10);
      setNovaDataEntrada(dEntrada);
      setNovaDataSaida(ehDayUse ? dEntrada : dSaida);
      setNovoQuartoId(Number(getVal(reserva, 'quartoid', 'quartoId') || 0));

      const ad = Math.max(0, Number(getVal(reserva, 'adultos', 'adultos') || 1));
      const cr = Math.max(0, Number(getVal(reserva, 'criancas', 'criancas') || 0));
      setNovoAdultos(ad);
      setNovoCriancas(cr);
      setNovoPacoteId(String(getVal(reserva, 'pacoteid', 'pacoteId') || ''));

      const valorInicial = Number(getVal(reserva, 'valortotal', 'valorTotal') || 0);
      setNovoValorTotal(valorInicial);
      setNovoValorTotalTexto(aplicarMascaraMoeda(valorInicial));
      setNovoValorTotalCustomizado(false);

      const obsTexto = getVal(reserva, 'observacoes', 'observacoes') || '';
      setNovasObservacoes(obsTexto);
      const ehTitularCortesia =
        obsTexto.toUpperCase().includes('(TITULAR)') && obsTexto.toUpperCase().includes('CORTESIA');
      setTitularCortesia(ehTitularCortesia);

      const idadesExtraidas = extrairIdadesDasObservacoes(obsTexto, cr);

      if (idadesExtraidas.length > 0) {
        while (idadesExtraidas.length < cr) {
          idadesExtraidas.push(6);
        }
        setNovasIdadesCriancas(idadesExtraidas);
      } else {
        const idadesIniciais = Array.from({ length: cr }).map(() => 6);
        setNovasIdadesCriancas(idadesIniciais);
      }
    }
  }, [aberto, reserva, ehDayUse]);

  useEffect(() => {
    let ativo = true;
    const carregarAcompanhantesDaReserva = async () => {
      if (!aberto || !reserva) {
        setAcompanhantes([]);
        setAcompanhantesRemovidos([]);
        return;
      }

      const resIdAtual = Number(getVal(reserva, 'reservaid', 'reservaId') || 0);
      if (!resIdAtual) return;

      setCarregandoAcomp(true);
      try {
        const resAcomps = await reservaService.listarAcompanhantesPorReserva(resIdAtual);
        if (!ativo) return;

        const validos =
          resAcomps.sucesso && Array.isArray(resAcomps.dados)
            ? resAcomps.dados.map((a: any) => ({
              ...a,
              acompanhanteid: Number(a.acompanhanteid ?? a.acompanhanteId),
              reservaid: Number(a.reservaid ?? a.reservaId),
              nomecompleto: a.nomecompleto || a.nomeCompleto || '',
              datanascimento: a.datanascimento || a.dataNascimento || null,
              menoridade: Boolean(a.menoridade ?? a.menorIdade ?? false),
              cortesia: Boolean(a.cortesia ?? false),
            }))
            : [];

        setAcompanhantes(validos);

        if (validos.length > 0) {
          const idadesCalc: number[] = [];
          validos.forEach((a: any) => {
            if (a.cortesia) return;
            const dtNasc = getVal(a, 'datanascimento', 'dataNascimento');
            if (dtNasc) {
              const age = calcularIdadeNumerica(dtNasc);
              if (age >= 0 && age <= 11) {
                idadesCalc.push(age);
              }
            } else if (getVal(a, 'menoridade', 'menoridade')) {
              idadesCalc.push(6);
            }
          });

          if (idadesCalc.length > 0) {
            setNovasIdadesCriancas(idadesCalc);
          }
        }
      } catch (e) {
        console.warn('[ModalAcoesReserva] Aviso ao carregar acompanhantes da API:', e);
      } finally {
        if (ativo) setCarregandoAcomp(false);
      }
    };

    carregarAcompanhantesDaReserva();
    return () => {
      ativo = false;
    };
  }, [aberto, reserva]);

  const handleDataEntradaChange = (val: string) => {
    setNovaDataEntrada(val);
    if (!val) return;

    if (ehDayUse) {
      setNovaDataSaida(val);
      if (!novoValorTotalCustomizado) {
        recalcularTotal(novoAdultos, novoCriancas, novoPacoteId, val, val, novasIdadesCriancas);
      }
      return;
    }

    const dEntrada = new Date(val.includes('T') ? val : `${val}T12:00:00`);
    dEntrada.setDate(dEntrada.getDate() + 1);
    const saidaCalculada = formatarDataLocalIso(dEntrada);
    setNovaDataSaida(saidaCalculada);

    if (!novoValorTotalCustomizado) {
      recalcularTotal(novoAdultos, novoCriancas, novoPacoteId, val, saidaCalculada, novasIdadesCriancas);
    }
  };

  const handleDataSaidaChange = (val: string) => {
    setNovaDataSaida(val);
    if (!val || !novaDataEntrada) return;

    if (!novoValorTotalCustomizado) {
      recalcularTotal(novoAdultos, novoCriancas, novoPacoteId, novaDataEntrada, val, novasIdadesCriancas);
    }
  };

  const handlePacoteChange = (pctId: string) => {
    setNovoPacoteId(pctId);
    recalcularTotal(novoAdultos, novoCriancas, pctId, novaDataEntrada, novaDataSaida, novasIdadesCriancas);
  };

  const handleAlterarAdultos = (qtd: number) => {
    const valClamped = Math.max(0, qtd);
    setNovoAdultos(valClamped);
    recalcularTotal(valClamped, novoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, novasIdadesCriancas);
  };

  const handleAlterarCriancas = (qtd: number) => {
    const valClamped = Math.max(0, qtd);
    setNovoCriancas(valClamped);
    let idades = [...novasIdadesCriancas];
    if (valClamped > idades.length) {
      while (idades.length < valClamped) idades.push(6);
    } else {
      idades = idades.slice(0, valClamped);
    }
    setNovasIdadesCriancas(idades);
    recalcularTotal(novoAdultos, valClamped, novoPacoteId, novaDataEntrada, novaDataSaida, idades);
  };

  const handleAlterarIdadeCrianca = (index: number, novaIdade: number) => {
    const idades = [...novasIdadesCriancas];
    idades[index] = novaIdade;
    setNovasIdadesCriancas(idades);
    recalcularTotal(novoAdultos, novoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, idades);
  };

  const verificarSeAcompanhanteEhCrianca = (acomp: any): { ehCrianca: boolean; idade: number } => {
    const dtNasc = getVal(acomp, 'datanascimento', 'dataNascimento');
    if (dtNasc) {
      const idade = calcularIdadeNumerica(dtNasc);
      if (idade >= 0 && idade <= 11) {
        return { ehCrianca: true, idade };
      }
      return { ehCrianca: false, idade };
    }
    if (getVal(acomp, 'menoridade', 'menoridade')) {
      return { ehCrianca: true, idade: 6 };
    }
    return { ehCrianca: false, idade: 18 };
  };

  const handleRemoverAcompanhante = (acomp: any) => {
    const id = Number(acomp.acompanhanteid || acomp.id);
    setAcompanhantesRemovidos((prev) => [...prev, acomp]);
    setAcompanhantes((prev) => prev.filter((a) => Number(a.acompanhanteid || a.id) !== id));

    if (acomp.cortesia) return;

    const { ehCrianca, idade } = verificarSeAcompanhanteEhCrianca(acomp);

    if (ehCrianca && novoCriancas > 0) {
      const proximoCriancas = Math.max(0, novoCriancas - 1);
      const idxRemover = novasIdadesCriancas.findIndex((i) => i === idade);
      const proximasIdades = [...novasIdadesCriancas];
      if (idxRemover >= 0) {
        proximasIdades.splice(idxRemover, 1);
      } else {
        proximasIdades.pop();
      }
      setNovoCriancas(proximoCriancas);
      setNovasIdadesCriancas(proximasIdades);
      recalcularTotal(novoAdultos, proximoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, proximasIdades);
    } else if (novoAdultos > 1) {
      const proximoAdultos = Math.max(1, novoAdultos - 1);
      setNovoAdultos(proximoAdultos);
      recalcularTotal(proximoAdultos, novoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, novasIdadesCriancas);
    }
  };

  const handleDataNascNovoAcompChange = (dataStr: string) => {
    setNascNovoAcomp(dataStr);
    if (!dataStr) return;
    const idade = calcularIdadeNumerica(dataStr);
    if (idade >= 0 && idade <= 5) {
      setCatNovoAcomp('GRATIS');
    } else if (idade >= 6 && idade <= 11) {
      setCatNovoAcomp('MEIA');
    } else {
      setCatNovoAcomp('ADULTO');
    }
  };

  const handleConfirmarNovoAcompanhante = () => {
    if (!nomeNovoAcomp.trim()) {
      setErro('Informe o nome completo do novo acompanhante.');
      return;
    }
    setErro(null);

    const novoItem: NovoAcompanhanteTemp = {
      tempId: `novo-${Date.now()}`,
      nomecompleto: nomeNovoAcomp.trim().toUpperCase(),
      documento: docNovoAcomp.trim(),
      datanascimento: nascNovoAcomp,
      categoria: catNovoAcomp,
    };

    setNovosAcompanhantes((prev) => [...prev, novoItem]);

    if (catNovoAcomp === 'ADULTO') {
      const proximoAdultos = novoAdultos + 1;
      setNovoAdultos(proximoAdultos);
      recalcularTotal(proximoAdultos, novoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, novasIdadesCriancas);
    } else {
      const idadeEstimada = nascNovoAcomp
        ? Math.min(11, Math.max(0, calcularIdadeNumerica(nascNovoAcomp)))
        : catNovoAcomp === 'GRATIS'
          ? 3
          : 8;
      const proximoCriancas = novoCriancas + 1;
      const proximasIdades = [...novasIdadesCriancas, idadeEstimada];
      setNovoCriancas(proximoCriancas);
      setNovasIdadesCriancas(proximasIdades);
      recalcularTotal(novoAdultos, proximoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, proximasIdades);
    }

    setNomeNovoAcomp('');
    setDocNovoAcomp('');
    setNascNovoAcomp('');
    setCatNovoAcomp('ADULTO');
    setExibindoFormNovoAcomp(false);
  };

  const handleRemoverNovoAcompanhanteTemp = (item: NovoAcompanhanteTemp) => {
    setNovosAcompanhantes((prev) => prev.filter((a) => a.tempId !== item.tempId));
    if (item.categoria === 'ADULTO' && novoAdultos > 1) {
      const proximoAdultos = novoAdultos - 1;
      setNovoAdultos(proximoAdultos);
      recalcularTotal(proximoAdultos, novoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, novasIdadesCriancas);
    } else if (item.categoria !== 'ADULTO' && novoCriancas > 0) {
      const proximoCriancas = novoCriancas - 1;
      const proximasIdades = novasIdadesCriancas.slice(0, proximoCriancas);
      setNovoCriancas(proximoCriancas);
      setNovasIdadesCriancas(proximasIdades);
      recalcularTotal(novoAdultos, proximoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, proximasIdades);
    }
  };

  const infoTarifa = useMemo(() => {
    return obterValorPorPessoa(novoPacoteId, novaDataEntrada, novaDataSaida);
  }, [novoPacoteId, novaDataEntrada, novaDataSaida, pacotesAtivos, ehDayUse]);

  const detalhamentoCalculo = useMemo(() => {
    const { valorPorPessoa, nomePacote } = infoTarifa;
    const dias = calcularDias(novaDataEntrada, novaDataSaida);
    const partes: string[] = [];

    partes.push(`${novoAdultos} adulto(s) pagante(s) x ${formatarMoeda(valorPorPessoa)}`);

    if (novoCriancas > 0) {
      let gratiss = 0;
      let meias = 0;
      for (let i = 0; i < novoCriancas; i++) {
        const id = novasIdadesCriancas[i] ?? 6;
        if (id <= 5) gratiss++;
        else meias++;
      }
      if (gratiss > 0) partes.push(`${gratiss} criança(s) grátis (0%)`);
      if (meias > 0) partes.push(`${meias} criança(s) meia (${formatarMoeda(valorPorPessoa * 0.5)})`);
    }

    return `${nomePacote ? `Pacote: ${nomePacote} (${dias} dia${dias > 1 ? 's' : ''}) • ` : ''}${partes.join(' + ')}`;
  }, [infoTarifa, novoAdultos, novoCriancas, novasIdadesCriancas, novaDataEntrada, novaDataSaida, ehDayUse]);

  const valorTotalAtualNum = Number(getVal(reserva, 'valortotal', 'valorTotal') || 0);
  const valorPagoNum = Number(getVal(reserva, 'valorpago', 'valorPago') || 0);
  const saldoAtualNum = Number(
    getVal(reserva, 'saldo', 'saldo') !== undefined
      ? getVal(reserva, 'saldo', 'saldo')
      : Math.max(0, valorTotalAtualNum - valorPagoNum)
  );

  const valorComplementarNum = desformatarMoeda(pagamentoComplementarRemarcacao);
  const valorPagoComComplemento = Number(
    (valorPagoNum + (valorComplementarNum > 0 ? valorComplementarNum : 0)).toFixed(2)
  );
  const saldoRestante = Number((novoValorTotal - valorPagoComComplemento).toFixed(2));
  const diferencaPacote = Number((novoValorTotal - valorTotalAtualNum).toFixed(2));

  const valorParcelaNum = desformatarMoeda(valorNovoPagamento);
  const novoTotalPagoPreview = Number((valorPagoNum + (valorParcelaNum > 0 ? valorParcelaNum : 0)).toFixed(2));
  const novoSaldoPreview = Number(Math.max(0, valorTotalAtualNum - novoTotalPagoPreview).toFixed(2));

  if (!aberto || !reserva) return null;

  const statusAtual = String(getVal(reserva, 'statusreserva', 'statusReserva') || '').toUpperCase();
  const estaHospedado = statusAtual === 'HOSPEDADO';
  const podeCheckin = statusAtual === 'RESERVADO' || statusAtual === 'PRE_RESERVA';
  const podeRegistrarPagamento = saldoAtualNum > 0 && statusAtual !== 'CANCELADA';
  const resId = Number(getVal(reserva, 'reservaid', 'reservaId'));
  const hospedeNome = getVal(reserva, 'hospedenome', 'hospedeNome') || 'Hóspede';
  const codigoReserva = getVal(reserva, 'codigo', 'codigo') || '';

  const handleAlternarTitularCortesia = () => {
    const proximoEstado = !titularCortesia;
    setTitularCortesia(proximoEstado);

    const proximoAdultos = proximoEstado ? Math.max(0, novoAdultos - 1) : novoAdultos + 1;

    setNovoAdultos(proximoAdultos);
    recalcularTotal(proximoAdultos, novoCriancas, novoPacoteId, novaDataEntrada, novaDataSaida, novasIdadesCriancas);

    const nomeTitularUpper = String(hospedeNome).trim().toUpperCase();
    const tagTitular = `${nomeTitularUpper} (Titular)`;
    setNovasObservacoes((prev) => {
      if (proximoEstado) {
        if (prev.toUpperCase().includes('(TITULAR)')) return prev;
        return prev ? `${prev}\n[Cortesia: ${tagTitular} - R$ 0,00]` : `[Cortesia: ${tagTitular} - R$ 0,00]`;
      } else {
        return prev
          .replace(new RegExp(`\\[Cortesia:\\s*${nomeTitularUpper}\\s*\\(Titular\\)\\s*-\\s*R\\$\\s*0,00\\]`, 'gi'), '')
          .replace(new RegExp(`,?\\s*${nomeTitularUpper}\\s*\\(Titular\\)`, 'gi'), '')
          .trim();
      }
    });
  };

  const handleSalvarNovoPagamento = async () => {
    if (carregando) return;
    setErro(null);
    setDetalhesErroModal(null);

    if (isNaN(valorParcelaNum) || valorParcelaNum <= 0) {
      setErro('Informe um valor de pagamento válido maior que R$ 0,00.');
      return;
    }

    if (valorParcelaNum > saldoAtualNum + 0.01) {
      setErro(
        `O valor informado (${formatarMoeda(valorParcelaNum)}) ultrapassa o saldo restante de ${formatarMoeda(saldoAtualNum)}.`
      );
      return;
    }

    try {
      setCarregando(true);

      const novoValorPagoTotal = Number((valorPagoNum + valorParcelaNum).toFixed(2));
      const novoSaldoFinal = Number(Math.max(0, valorTotalAtualNum - novoValorPagoTotal).toFixed(2));
      const novoStatusPag: StatusPagamento =
        novoSaldoFinal <= 0 ? 'PAGO' : novoValorPagoTotal > 0 ? 'PARCIAL' : 'PENDENTE';

      const dataHojeBr = new Date().toLocaleDateString('pt-BR');
      const obsAtual = String(getVal(reserva, 'observacoes', 'observacoes') || '').trim();
      const notaPagamento = `[Pagamento adicional em ${dataHojeBr}: +${formatarMoeda(valorParcelaNum)} via ${formaNovoPagamento}${obsNovoPagamento.trim() ? ` (${obsNovoPagamento.trim()})` : ''
        } | Total Pago: ${formatarMoeda(novoValorPagoTotal)} | Saldo: ${formatarMoeda(novoSaldoFinal)}]`;
      const observacoesAtualizadas = obsAtual ? `${obsAtual}\n${notaPagamento}` : notaPagamento;

      const dEntrada = String(getVal(reserva, 'dataentrada', 'dataEntrada') || '').slice(0, 10);
      const dSaida = String(getVal(reserva, 'datasaida', 'dataSaida') || dEntrada).slice(0, 10);
      const dReserva = String(getVal(reserva, 'datareserva', 'dataReserva') || dEntrada).slice(0, 10);
      const diasCalculados = Math.max(1, calcularDias(dEntrada, dSaida));
      const valorDiariaCalculado = Number((valorTotalAtualNum / diasCalculados).toFixed(2));

      const updatePayload: any = {
        reservaId: resId,
        codigo: codigoReserva,
        quartoId: Number(getVal(reserva, 'quartoid', 'quartoId') || (ehDayUse ? 17 : 0)),
        hospedeId: Number(getVal(reserva, 'hospedeid', 'hospedeId')),
        cadastroId: getVal(reserva, 'cadastroid', 'cadastroId')
          ? Number(getVal(reserva, 'cadastroid', 'cadastroId'))
          : null,
        pacoteId: getVal(reserva, 'pacoteid', 'pacoteId') ? Number(getVal(reserva, 'pacoteid', 'pacoteId')) : null,
        dataEntrada: formatarDataParaApi(dEntrada),
        dataSaida: formatarDataParaApi(ehDayUse ? dEntrada : dSaida),
        dataReserva: formatarDataParaApi(dReserva),
        statusReserva: statusAtual || 'RESERVADO',
        tipoAtendimento: ehDayUse ? 'DAY_USE' : getVal(reserva, 'tipoatendimento', 'tipoAtendimento') || 'HOSPEDAGEM',
        adultos: Number(getVal(reserva, 'adultos', 'adultos') || 1),
        criancas: Number(getVal(reserva, 'criancas', 'criancas') || 0),
        valorDiaria: valorDiariaCalculado,
        valorTotal: valorTotalAtualNum,
        valorPago: novoValorPagoTotal,
        saldo: novoSaldoFinal,
        formaPagamento: formaNovoPagamento,
        statusPagamento: novoStatusPag,
        observacoes: observacoesAtualizadas.slice(0, 1000),
        observacoesCheckout: (getVal(reserva, 'observacoes_checkout', 'observacoesCheckout') || '').slice(0, 1000),
        ativo: true,
      };

      const resUpdate = await reservaService.atualizar(resId, updatePayload);

      if (!resUpdate.sucesso) {
        const respAny = resUpdate as any;
        let mensagemErroFormatada = resUpdate.erro || 'Erro ao atualizar pagamento da reserva.';
        const errosObj = respAny?.detalhes?.errors || respAny?.dados?.errors || respAny?.errors;
        if (errosObj && typeof errosObj === 'object') {
          const listaErros = Object.entries(errosObj)
            .map(([campo, msgs]: [string, any]) => `• ${campo}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
            .join('\n');
          mensagemErroFormatada = `Falha na validação do servidor:\n${listaErros}`;
        }
        setErro(mensagemErroFormatada);
        setDetalhesErroModal(JSON.stringify(resUpdate, null, 2));
        return;
      }

      const resPag = await pagamentoService.criar({
        reservaid: resId,
        valor: valorParcelaNum,
        formapagamento: formaNovoPagamento as FormaPagamento,
        status: 'PAGO',
        datapagamento: new Date().toISOString(),
        tipolancamento: 'SINAL_RESERVA',
        ativo: true,
      });

      if (!resPag.sucesso) {
        console.warn('[ModalAcoesReserva] Reserva atualizada, mas houve aviso ao lançar pagamento:', resPag.erro);
      }

      await recarregarDados(true);

      if (onSucesso) {
        onSucesso(
          `Pagamento de ${formatarMoeda(valorParcelaNum)} registrado na reserva ${codigoReserva}! Total pago: ${formatarMoeda(
            novoValorPagoTotal
          )} | Saldo restante: ${formatarMoeda(novoSaldoFinal)}.`
        );
      }
      onFechar();
    } catch (err: any) {
      setErro(err?.message || 'Erro inesperado ao registrar pagamento.');
      setDetalhesErroModal(JSON.stringify(err, Object.getOwnPropertyNames(err), 2));
    } finally {
      setCarregando(false);
    }
  };

  const handleConfirmarRemarcacao = async () => {
    if (carregando) return;
    setErro(null);
    setDetalhesErroModal(null);

    if (!novaDataEntrada || !novaDataSaida) {
      setErro('Informe as novas datas de entrada e saída.');
      return;
    }

    if (!ehDayUse && novaDataEntrada >= novaDataSaida) {
      setErro('A data de saída deve ser posterior à data de entrada.');
      return;
    }

    if (ehDayUse && novaDataEntrada > novaDataSaida) {
      setErro('A data de saída não pode ser anterior à data de entrada.');
      return;
    }

    const quartoDestinoId = ehDayUse
      ? Number(getVal(reserva, 'quartoid', 'quartoId')) || 17
      : novoQuartoId || Number(getVal(reserva, 'quartoid', 'quartoId'));

    if (!quartoDestinoId) {
      setErro('Selecione uma acomodação disponível para a reserva.');
      return;
    }

    if (valorComplementarNum > 0 && valorPagoComComplemento > novoValorTotal + 0.01) {
      setErro(
        `O pagamento complementar (${formatarMoeda(valorComplementarNum)}) ultrapassa o novo valor total da reserva (${formatarMoeda(novoValorTotal)}).`
      );
      return;
    }

    try {
      setCarregando(true);

      if (!ehDayUse) {
        const conflito = (reservas || []).find((r: any) => {
          const rQuarto = Number(getVal(r, 'quartoid', 'quartoId'));
          const rId = Number(getVal(r, 'reservaid', 'reservaId'));
          const rStatus = String(getVal(r, 'statusreserva', 'statusReserva') || '').toUpperCase();
          const rEntrada = String(getVal(r, 'dataentrada', 'dataEntrada') || '').slice(0, 10);
          const rSaida = String(getVal(r, 'datasaida', 'dataSaida') || '').slice(0, 10);

          return (
            rQuarto === Number(quartoDestinoId) &&
            rId !== resId &&
            ['RESERVADO', 'HOSPEDADO', 'PRE_RESERVA'].includes(rStatus) &&
            rEntrada < novaDataSaida &&
            rSaida > novaDataEntrada
          );
        });

        if (conflito) {
          const qConflito: any = (quartos || []).find(
            (q: any) => Number(getVal(q, 'quartoid', 'quartoId')) === quartoDestinoId
          );
          const codQuarto =
            getVal(qConflito, 'codigoidentificador', 'codigoIdentificador') ||
            getVal(qConflito, 'numero', 'numero') ||
            quartoDestinoId;
          const codConflito = getVal(conflito, 'codigo', 'codigo');
          setErro(`O Quarto #${codQuarto} já possui outra reserva (${codConflito}) no período selecionado.`);
          return;
        }
      }

      const quartoEscolhido: any = (quartos || []).find(
        (q: any) => Number(getVal(q, 'quartoid', 'quartoId')) === quartoDestinoId
      );
      const novoSaldo = Number((novoValorTotal - valorPagoComComplemento).toFixed(2));
      const novoStatusPagamento: StatusPagamento =
        novoSaldo <= 0 ? 'PAGO' : valorPagoComComplemento > 0 ? 'PARCIAL' : 'PENDENTE';

      const resumoSaldoTexto =
        novoSaldo > 0
          ? `Saldo a pagar no check-out: ${formatarMoeda(novoSaldo)}`
          : novoSaldo < 0
            ? `Crédito excedente para consumo ou devolução: ${formatarMoeda(Math.abs(novoSaldo))}`
            : 'Reserva 100% quitada com crédito';

      const codQuartoEscolhido = ehDayUse
        ? 'DAY_USE'
        : getVal(quartoEscolhido, 'codigoidentificador', 'codigoIdentificador') ||
          getVal(quartoEscolhido, 'numero', 'numero') ||
          quartoDestinoId;

      const detalhesAcompTexto = [
        acompanhantesRemovidos.length > 0
          ? `Retirado(s): ${acompanhantesRemovidos.map((a) => a.nomecompleto).join(', ')}`
          : '',
        novosAcompanhantes.length > 0
          ? `Incluído(s): ${novosAcompanhantes.map((a) => a.nomecompleto).join(', ')}`
          : '',
        valorComplementarNum > 0
          ? `Sinal adicional: +${formatarMoeda(valorComplementarNum)} (${formaComplementarRemarcacao})`
          : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const notaAutomatica = `[Alteração em ${new Date().toLocaleDateString('pt-BR')}: ${novoAdultos} adulto(s)${
        novoCriancas > 0 ? `, ${novoCriancas} criança(s)` : ''
      } (${ehDayUse ? 'Day Use' : `Quarto #${codQuartoEscolhido}`}) em ${formatarData(novaDataEntrada)}${
        !ehDayUse ? ` a ${formatarData(novaDataSaida)}` : ''
      }.${detalhesAcompTexto ? ` ${detalhesAcompTexto}.` : ''} Novo Total: ${formatarMoeda(
        novoValorTotal
      )} | Já Pago: ${formatarMoeda(valorPagoComComplemento)} | ${resumoSaldoTexto}]`;

      let observacoesFinal = novasObservacoes.trim();
      if (!observacoesFinal.includes(notaAutomatica)) {
        observacoesFinal = observacoesFinal ? `${observacoesFinal}\n${notaAutomatica}` : notaAutomatica;
      }

      const statusFinal = statusAtual === 'CREDITO' ? 'RESERVADO' : statusAtual || 'RESERVADO';
      const hospedeId = Number(getVal(reserva, 'hospedeid', 'hospedeId'));
      const cadastroId = getVal(reserva, 'cadastroid', 'cadastroId');
      const saidaFinal = ehDayUse ? novaDataEntrada : novaDataSaida;
      const diasCalculados = Math.max(1, calcularDias(novaDataEntrada, saidaFinal));
      const valorDiariaCalculado = Number((novoValorTotal / diasCalculados).toFixed(2));

      const updatePayload: any = {
        reservaId: resId,
        codigo: codigoReserva,
        quartoId: Number(quartoDestinoId),
        hospedeId,
        cadastroId: cadastroId ? Number(cadastroId) : null,
        pacoteId: novoPacoteId ? Number(novoPacoteId) : null,
        dataEntrada: formatarDataParaApi(novaDataEntrada),
        dataSaida: formatarDataParaApi(saidaFinal),
        dataReserva: formatarDataParaApi(
          String(getVal(reserva, 'datareserva', 'dataReserva') || novaDataEntrada).slice(0, 10)
        ),
        statusReserva: statusFinal,
        tipoAtendimento: ehDayUse ? 'DAY_USE' : getVal(reserva, 'tipoatendimento', 'tipoAtendimento') || 'HOSPEDAGEM',
        adultos: Number(novoAdultos),
        criancas: Number(novoCriancas),
        valorDiaria: valorDiariaCalculado,
        valorTotal: Number(novoValorTotal),
        valorPago: valorPagoComComplemento,
        saldo: novoSaldo,
        formaPagamento:
          valorComplementarNum > 0
            ? formaComplementarRemarcacao
            : getVal(reserva, 'formapagamento', 'formaPagamento') || 'PIX',
        statusPagamento: novoStatusPagamento,
        observacoes: observacoesFinal.slice(0, 1000),
        observacoesCheckout: (getVal(reserva, 'observacoes_checkout', 'observacoesCheckout') || '').slice(0, 1000),
        ativo: true,
      };

      const resUpdate = await reservaService.atualizar(resId, updatePayload);

      if (!resUpdate.sucesso) {
        const respAny = resUpdate as any;
        let mensagemErroFormatada = resUpdate.erro || 'Erro ao atualizar dados da reserva.';

        const errosObj = respAny?.detalhes?.errors || respAny?.dados?.errors || respAny?.errors;
        if (errosObj && typeof errosObj === 'object') {
          const listaErros = Object.entries(errosObj)
            .map(([campo, msgs]: [string, any]) => `• ${campo}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
            .join('\n');
          mensagemErroFormatada = `Falha na validação do servidor:\n${listaErros}`;
        }

        setErro(mensagemErroFormatada);
        setDetalhesErroModal(JSON.stringify(resUpdate, null, 2));
        return;
      }

      if (valorComplementarNum > 0) {
        await pagamentoService.criar({
          reservaid: resId,
          valor: valorComplementarNum,
          formapagamento: formaComplementarRemarcacao as FormaPagamento,
          status: 'PAGO',
          datapagamento: new Date().toISOString(),
          tipolancamento: 'SINAL_RESERVA',
          ativo: true,
        });
      }

      if (novosAcompanhantes.length > 0 || acompanhantesRemovidos.length > 0) {
        await reservaService.sincronizarAcompanhantes(resId, {
          novos: novosAcompanhantes.map((a) => ({
            nomeCompleto: a.nomecompleto,
            documento: a.documento || null,
            dataNascimento: a.datanascimento ? `${a.datanascimento}T12:00:00Z` : null,
            menorIdade: a.categoria !== 'ADULTO',
            observacoes:
              a.categoria === 'GRATIS'
                ? 'Criança (0-5 anos - Grátis)'
                : a.categoria === 'MEIA'
                  ? 'Criança (6-11 anos - Meia)'
                  : 'Adulto',
            cortesia: false,
          })),
          removidosIds: acompanhantesRemovidos
            .map((a) => Number(a.acompanhanteid || a.id))
            .filter((id) => id > 0),
        });
      }

      if (!ehDayUse) {
        const quartoAntigoId = Number(getVal(reserva, 'quartoid', 'quartoId'));
        if (statusAtual === 'CREDITO' || quartoAntigoId !== Number(quartoDestinoId)) {
          await atualizarStatusQuarto(quartoDestinoId, 'RESERVADO');
          if (quartoAntigoId && quartoAntigoId !== Number(quartoDestinoId) && statusAtual !== 'CREDITO') {
            await atualizarStatusQuarto(quartoAntigoId, 'DISPONIVEL');
          }
        }
      }

      await recarregarDados(true);

      if (onSucesso) {
        onSucesso(
          `Reserva ${codigoReserva} atualizada com sucesso (${novoAdultos} adulto(s)${
            novoCriancas > 0 ? `, ${novoCriancas} criança(s)` : ''
          })! Novo Total: ${formatarMoeda(novoValorTotal)} | Já Pago: ${formatarMoeda(
            valorPagoComComplemento
          )} | ${resumoSaldoTexto}.`
        );
      }
      onFechar();
    } catch (err: any) {
      setErro(err?.message || 'Erro inesperado ao salvar alterações.');
      setDetalhesErroModal(JSON.stringify(err, Object.getOwnPropertyNames(err), 2));
    } finally {
      setCarregando(false);
    }
  };

  const handleSuspenderCredito = async () => {
    setErro(null);
    try {
      setCarregando(true);
      const res = await suspenderReservaComCredito(resId, motivoSuspencao.trim());
      if (res.sucesso) {
        if (onSucesso) onSucesso(res.mensagem);
        onFechar();
      } else {
        setErro(res.mensagem || 'Não foi possível suspender a reserva.');
      }
    } catch (err: any) {
      setErro(err?.message || 'Erro inesperado.');
    } finally {
      setCarregando(false);
    }
  };

  const handleCheckin = async () => {
    setErro(null);
    try {
      setCarregando(true);
      const res = await realizarCheckin(resId);
      if (res.sucesso) {
        if (onSucesso) onSucesso(res.mensagem);
        onFechar();
      } else {
        setErro(res.mensagem);
      }
    } catch (err: any) {
      setErro(err?.message || 'Erro ao realizar check-in.');
    } finally {
      setCarregando(false);
    }
  };

  const handleCheckout = () => {
    onFechar();
    navegarPara('checkout');
  };

  const handleCancelar = async () => {
    if (!window.confirm(`Tem certeza de que deseja cancelar a reserva ${codigoReserva}?`)) return;
    setErro(null);
    try {
      setCarregando(true);
      const res = await cancelarReserva(resId, 'Cancelada no Mapa de Reservas');
      if (res.sucesso) {
        if (onSucesso) onSucesso(res.mensagem);
        onFechar();
      } else {
        setErro(res.mensagem);
      }
    } catch (err: any) {
      setErro(err?.message || 'Erro ao cancelar reserva.');
    } finally {
      setCarregando(false);
    }
  };

  const copiarErroParaClipboard = () => {
    const texto = `${erro}\n\nDetalhes Técnicos:\n${detalhesErroModal}`;
    navigator.clipboard.writeText(texto);
    setErroCopiado(true);
    setTimeout(() => setErroCopiado(false), 3000);
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-[#c1c9bf] overflow-hidden my-4 animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-[#053d1e] px-6 py-4 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/10 rounded-xl">
                {ehDayUse ? (
                  <Sun className="w-5 h-5 text-amber-300" />
                ) : (
                  <Bed className="w-5 h-5 text-emerald-300" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold font-['Manrope']">
                  {ehDayUse ? 'Detalhes & Ações — Day Use' : 'Detalhes & Ações da Reserva'}
                </h2>
                <p className="text-xs text-white/80">
                  Código {codigoReserva} • {hospedeNome}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onFechar}
              className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {erro && (
              <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-900 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 font-bold text-red-800">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                    <span className="whitespace-pre-line">{erro}</span>
                  </div>
                  {detalhesErroModal && (
                    <button
                      type="button"
                      onClick={copiarErroParaClipboard}
                      className="px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-900 font-bold text-[10px] flex items-center gap-1 cursor-pointer shrink-0"
                      title="Copiar erro completo para depuração"
                    >
                      {erroCopiado ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                      <span>{erroCopiado ? 'Copiado!' : 'Copiar'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <User className="w-4 h-4 text-[#053d1e]" />
                  {hospedeNome}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    statusAtual === 'CREDITO'
                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                      : 'bg-[#e6f4ea] text-[#053d1e]'
                  }`}
                >
                  {statusAtual === 'CREDITO' ? 'CRÉDITO RETIDO' : statusAtual}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[11px] pt-2 border-t border-slate-200/70">
                <div>
                  <span className="text-slate-400 block">Modalidade / Quarto:</span>
                  <span className="font-bold text-slate-800 text-xs">
                    {ehDayUse
                      ? '☀️ Day Use (Sem Quarto)'
                      : `Quarto #${codigoQuartoVisual} ${
                          getVal(reserva, 'quartocategoria', 'quartoCategoria')
                            ? `(${getVal(reserva, 'quartocategoria', 'quartoCategoria')})`
                            : ''
                        }`}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Hóspedes Pagantes:</span>
                  <span className="font-bold text-slate-800 text-xs">
                    {getVal(reserva, 'adultos', 'adultos') || 0} adulto(s)
                    {getVal(reserva, 'criancas', 'criancas')
                      ? `, ${getVal(reserva, 'criancas', 'criancas')} criança(s)`
                      : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Período Contratado:</span>
                  <span className="font-bold text-[#053d1e] text-xs">
                    {ehDayUse
                      ? formatarData(getVal(reserva, 'dataentrada', 'dataEntrada'))
                      : `${formatarData(getVal(reserva, 'dataentrada', 'dataEntrada'))} até ${formatarData(
                          getVal(reserva, 'datasaida', 'dataSaida')
                        )}`}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Valor Total:</span>
                  <span className="font-bold text-slate-800">{formatarMoeda(valorTotalAtualNum)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Valor Já Pago (Sinal):</span>
                  <span className="font-bold text-emerald-700">{formatarMoeda(valorPagoNum)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Saldo Restante:</span>
                  <span className={`font-bold ${saldoAtualNum > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                    {formatarMoeda(saldoAtualNum)}
                  </span>
                </div>
              </div>

              {reserva.observacoes && (
                <div className="p-2.5 bg-slate-100/70 rounded-lg text-[11px] text-slate-700 border border-slate-200 whitespace-pre-line">
                  <span className="font-bold text-slate-900">Observações: </span>
                  {reserva.observacoes}
                </div>
              )}
            </div>

            {registrandoPagamento ? (
              <div className="bg-emerald-50/80 border border-emerald-300 rounded-xl p-4 space-y-3.5 animate-in fade-in">
                <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
                  <div className="flex items-center gap-2 text-[#053d1e] font-bold text-xs">
                    <CreditCard className="w-4 h-4 text-[#053d1e] shrink-0" />
                    <span>Registrar Pagamento Adicional / Abater Saldo</span>
                  </div>
                  <span className="text-[10px] font-bold bg-[#053d1e] text-white px-2 py-0.5 rounded-full">
                    Saldo Atual: {formatarMoeda(saldoAtualNum)}
                  </span>
                </div>

                <p className="text-[11px] text-emerald-950 leading-relaxed">
                  O valor informado abaixo será <strong>somado</strong> aos{' '}
                  <strong>{formatarMoeda(valorPagoNum)}</strong> já pagos pelo hóspede.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Valor Recebido Agora (R$) *
                      </label>
                      <button
                        type="button"
                        onClick={() => setValorNovoPagamento(aplicarMascaraMoeda(saldoAtualNum))}
                        className="text-[10px] font-bold text-emerald-800 hover:underline cursor-pointer"
                      >
                        Quitar Total ({formatarMoeda(saldoAtualNum)})
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="R$ 0,00"
                      value={valorNovoPagamento}
                      onChange={(e) => setValorNovoPagamento(aplicarMascaraMoeda(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-white border border-emerald-300 rounded-lg outline-none focus:border-[#053d1e] font-extrabold text-[#053d1e]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Forma de Pagamento *</label>
                    <select
                      value={formaNovoPagamento}
                      onChange={(e) => setFormaNovoPagamento(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-[#c1c9bf] rounded-lg outline-none focus:border-[#053d1e] font-bold text-slate-800 h-[38px]"
                    >
                      <option value="PIX">PIX</option>
                      <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                      <option value="CARTAO_DEBITO">Cartão de Débito</option>
                      <option value="TRANSFERENCIA">Transferência Bancária</option>
                      <option value="DINHEIRO">Dinheiro</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Observação / Comprovante (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 2ª parcela do sinal paga via PIX em 05/12"
                    value={obsNovoPagamento}
                    onChange={(e) => setObsNovoPagamento(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#c1c9bf] rounded-lg outline-none focus:border-[#053d1e]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-white p-2.5 rounded-xl border border-emerald-200">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Total da Reserva</span>
                    <span className="font-bold text-xs text-slate-900">{formatarMoeda(valorTotalAtualNum)}</span>
                  </div>
                  <div className="border-x border-slate-100">
                    <span className="text-[10px] text-emerald-700 block">Novo Total Pago</span>
                    <span className="font-extrabold text-xs text-emerald-800">
                      {formatarMoeda(novoTotalPagoPreview)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Novo Saldo Restante</span>
                    <span
                      className={`font-extrabold text-xs ${
                        novoSaldoPreview > 0 ? 'text-amber-800' : 'text-emerald-700'
                      }`}
                    >
                      {formatarMoeda(novoSaldoPreview)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-emerald-200/60">
                  <button
                    type="button"
                    onClick={() => {
                      setRegistrandoPagamento(false);
                      setErro(null);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    disabled={carregando || valorParcelaNum <= 0}
                    onClick={handleSalvarNovoPagamento}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#053d1e] hover:bg-[#043017] cursor-pointer shadow-xs disabled:opacity-50 transition-all"
                  >
                    {carregando ? (
                      <LoaderCircle className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>Confirmar & Atualizar Saldo</span>
                  </button>
                </div>
              </div>
            ) : remarcandoDatas ? (
              <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-4 space-y-4 animate-in fade-in">
                <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2">
                  <div className="flex items-center gap-2 text-[#053d1e] font-bold text-xs">
                    <Users className="w-4 h-4 text-[#053d1e] shrink-0" />
                    <span>
                      {statusAtual === 'CREDITO'
                        ? 'Remarcar / Reativar Reserva em Crédito'
                        : ehDayUse
                          ? 'Alterar Hóspedes ou Data do Day Use'
                          : 'Alterar Hóspedes, Quarto ou Datas'}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold bg-[#053d1e] text-white px-2 py-0.5 rounded-full">
                    Sinal Já Pago: {formatarMoeda(valorPagoNum)}
                  </span>
                </div>

                <p className="text-[11px] text-emerald-900 leading-relaxed">
                  Retire ou adicione acompanhantes, ou ajuste datas. Os{' '}
                  <strong>{formatarMoeda(valorPagoNum)}</strong> já pagos ficam mantidos como abatimento direto no
                  saldo do check-out.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {ehDayUse ? 'Data do Day Use:' : 'Data de Entrada:'}
                    </label>
                    <input
                      type="date"
                      value={novaDataEntrada}
                      onChange={(e) => handleDataEntradaChange(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-[#c1c9bf] rounded-lg outline-none focus:border-[#053d1e] font-bold text-[#053d1e]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Data de Saída:</label>
                    <input
                      type="date"
                      min={novaDataEntrada}
                      disabled={ehDayUse}
                      value={ehDayUse ? novaDataEntrada : novaDataSaida}
                      onChange={(e) => handleDataSaidaChange(e.target.value)}
                      className={`w-full px-3 py-1.5 text-xs border border-[#c1c9bf] rounded-lg outline-none font-bold ${
                        ehDayUse
                          ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                          : 'bg-white focus:border-[#053d1e] text-[#053d1e]'
                      }`}
                    />
                  </div>
                </div>

                <div className={`grid grid-cols-1 ${ehDayUse ? '' : 'sm:grid-cols-2'} gap-3`}>
                  {!ehDayUse && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-bold text-slate-700">Acomodação / Quarto:</label>
                        <span className="text-[10px] font-bold text-emerald-700">
                          ({quartosDisponiveis.length} disponíveis)
                        </span>
                      </div>
                      <select
                        value={novoQuartoId}
                        onChange={(e) => setNovoQuartoId(Number(e.target.value))}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-[#c1c9bf] rounded-lg outline-none focus:border-[#053d1e] font-bold text-[#053d1e]"
                      >
                        <option value={0}>Selecione uma acomodação livre...</option>
                        {quartosDisponiveis.map((q: any) => {
                          const qId = Number(getVal(q, 'quartoid', 'quartoId'));
                          const cod =
                            getVal(q, 'codigoidentificador', 'codigoIdentificador') || getVal(q, 'numero', 'numero');
                          const cat = getVal(q, 'categoria', 'categoria');
                          return (
                            <option key={qId} value={qId}>
                              Quarto #{cod} — {cat}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Pacote Promocional / Tarifa:
                    </label>
                    <select
                      value={novoPacoteId}
                      onChange={(e) => handlePacoteChange(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-[#c1c9bf] rounded-lg outline-none focus:border-[#053d1e] font-bold text-[#053d1e]"
                    >
                      <option value="">Detectar automático pelos dias...</option>
                      {pacotesAtivos.map((p: any) => {
                        const pId = String(getVal(p, 'pacoteid', 'pacoteId'));
                        const pNome = getVal(p, 'nome', 'nome');
                        const pValor = Number(getVal(p, 'valor', 'valor') || 0);
                        const pDias = getVal(p, 'quantidadedias', 'quantidadeDias');
                        return (
                          <option key={pId} value={pId}>
                            {pNome} ({formatarMoeda(pValor)}/pessoa • {pDias}d)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-[#c1c9bf] p-3 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#053d1e]" />
                      Composição de Hóspedes Pagantes ({novoAdultos + novoCriancas} pessoas)
                    </span>
                    <span className="text-[11px] text-slate-600 font-semibold">
                      Tarifa: <strong>{formatarMoeda(infoTarifa.valorPorPessoa)}</strong> / adulto
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div>
                        <span className="block text-xs font-bold text-slate-800">Adultos</span>
                        <span className="block text-[10px] text-slate-500">12+ anos (Integral)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAlterarAdultos(novoAdultos - 1)}
                          disabled={novoAdultos <= 0}
                          className="w-6 h-6 rounded-md bg-white border border-slate-300 text-slate-700 flex items-center justify-center font-bold text-xs hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-extrabold text-xs text-slate-900 w-6 text-center">{novoAdultos}</span>
                        <button
                          type="button"
                          onClick={() => handleAlterarAdultos(novoAdultos + 1)}
                          className="w-6 h-6 rounded-md bg-white border border-slate-300 text-slate-700 flex items-center justify-center font-bold text-xs hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div>
                        <span className="block text-xs font-bold text-slate-800">Crianças</span>
                        <span className="block text-[10px] text-slate-500">0 a 11 anos</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAlterarCriancas(novoCriancas - 1)}
                          disabled={novoCriancas <= 0}
                          className="w-6 h-6 rounded-md bg-white border border-slate-300 text-slate-700 flex items-center justify-center font-bold text-xs hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-extrabold text-xs text-slate-900 w-6 text-center">{novoCriancas}</span>
                        <button
                          type="button"
                          onClick={() => handleAlterarCriancas(novoCriancas + 1)}
                          className="w-6 h-6 rounded-md bg-white border border-slate-300 text-slate-700 flex items-center justify-center font-bold text-xs hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {novoCriancas > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <span className="text-[10px] font-bold text-slate-600 block">
                        Idade de cada criança (0 a 5 anos = Grátis • 6 a 11 anos = Meia):
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {Array.from({ length: novoCriancas }).map((_, idx) => {
                          const idade = novasIdadesCriancas[idx] ?? 6;
                          const eGratis = idade <= 5;
                          return (
                            <div
                              key={idx}
                              className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200 text-xs"
                            >
                              <span className="text-[10px] text-slate-500 font-semibold">Criança {idx + 1}:</span>
                              <select
                                value={idade}
                                onChange={(e) => handleAlterarIdadeCrianca(idx, Number(e.target.value))}
                                className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-xs font-bold"
                              >
                                {Array.from({ length: 12 }).map((_, a) => (
                                  <option key={a} value={a}>
                                    {a} {a === 1 ? 'ano' : 'anos'} {a <= 5 ? '(Grátis)' : '(Meia)'}
                                  </option>
                                ))}
                              </select>
                              <span
                                className={`text-[10px] font-bold ${eGratis ? 'text-emerald-700' : 'text-amber-700'}`}
                              >
                                {eGratis ? 'Grátis' : 'Meia (50%)'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-700">
                        Integrantes da Reserva ({1 + acompanhantes.length + novosAcompanhantes.length} pessoas no total):
                      </span>
                      {!exibindoFormNovoAcomp && (
                        <button
                          type="button"
                          onClick={() => setExibindoFormNovoAcomp(true)}
                          className="flex items-center gap-1 text-[10px] font-bold text-[#053d1e] bg-emerald-100/80 hover:bg-emerald-200/80 px-2 py-1 rounded-md transition-colors cursor-pointer"
                        >
                          <UserPlus className="w-3 h-3" />
                          <span>+ Incluir Acompanhante</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-lg bg-[#e6f4ea]/70 border border-emerald-300 text-xs">
                      <div className="flex items-center gap-1.5 truncate">
                        <User className="w-3.5 h-3.5 text-[#053d1e] shrink-0" />
                        <span className="font-extrabold text-[#053d1e] truncate">{hospedeNome}</span>
                        <span className="text-[9px] font-extrabold bg-[#053d1e] text-white px-1.5 py-0.5 rounded shrink-0">
                          TITULAR
                        </span>
                        {titularCortesia ? (
                          <span className="text-[9px] font-bold bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded shrink-0 border border-purple-300">
                            Cortesia (R$ 0,00)
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded shrink-0 border border-emerald-300">
                            Inteira (Pagante)
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleAlternarTitularCortesia}
                        title={
                          titularCortesia
                            ? 'Marcar titular como pagante (Inteira)'
                            : 'Marcar titular como Cortesia (isento)'
                        }
                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer shrink-0 transition-colors ${
                          titularCortesia
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'bg-purple-100 text-purple-900 hover:bg-purple-200 border border-purple-300'
                        }`}
                      >
                        {titularCortesia ? 'Cobrar Inteira' : 'Dar Cortesia'}
                      </button>
                    </div>

                    {exibindoFormNovoAcomp && (
                      <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[11px] text-[#053d1e]">Novo Acompanhante</span>
                          <button
                            type="button"
                            onClick={() => setExibindoFormNovoAcomp(false)}
                            className="text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Nome completo *"
                            value={nomeNovoAcomp}
                            onChange={(e) => setNomeNovoAcomp(e.target.value.toUpperCase())}
                            className="px-2.5 py-1.5 rounded bg-white border border-slate-300 text-xs font-semibold uppercase outline-none focus:border-[#053d1e]"
                          />
                          <input
                            type="text"
                            placeholder="CPF ou RG (opcional)"
                            value={docNovoAcomp}
                            onChange={(e) => setDocNovoAcomp(e.target.value)}
                            className="px-2.5 py-1.5 rounded bg-white border border-slate-300 text-xs outline-none focus:border-[#053d1e]"
                          />
                          <div>
                            <label className="text-[10px] text-slate-500 block">Data Nascimento (opcional)</label>
                            <input
                              type="date"
                              value={nascNovoAcomp}
                              onChange={(e) => handleDataNascNovoAcompChange(e.target.value)}
                              className="w-full px-2 py-1 rounded bg-white border border-slate-300 text-xs outline-none focus:border-[#053d1e]"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 block">Tarifa Aplicada</label>
                            <select
                              value={catNovoAcomp}
                              onChange={(e) => setCatNovoAcomp(e.target.value as any)}
                              className="w-full px-2 py-1 rounded bg-white border border-slate-300 text-xs font-bold text-[#053d1e] outline-none"
                            >
                              <option value="ADULTO">Adulto — Inteira (100%)</option>
                              <option value="MEIA">Criança 6–11 anos — Meia (50%)</option>
                              <option value="GRATIS">Criança 0–5 anos — Grátis (0%)</option>
                            </select>
                          </div>
                        </div>
                        <div className="flex justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setExibindoFormNovoAcomp(false)}
                            className="px-2.5 py-1 rounded border border-slate-300 text-[11px] font-semibold text-slate-600 hover:bg-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmarNovoAcompanhante}
                            className="px-3 py-1 rounded bg-[#053d1e] text-white text-[11px] font-bold hover:bg-[#043017] cursor-pointer"
                          >
                            Adicionar & Recalcular
                          </button>
                        </div>
                      </div>
                    )}

                    {carregandoAcomp ? (
                      <p className="text-[11px] text-slate-400 italic">Carregando acompanhantes...</p>
                    ) : (
                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        {acompanhantes.map((acomp: any, idx: number) => {
                          const { ehCrianca, idade } = verificarSeAcompanhanteEhCrianca(acomp);
                          return (
                            <div
                              key={acomp.acompanhanteid || acomp.id || idx}
                              className="flex items-center justify-between p-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                            >
                              <div className="flex items-center gap-1.5 truncate">
                                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="font-semibold text-slate-800 truncate">{acomp.nomecompleto}</span>
                                {acomp.cortesia ? (
                                  <span className="text-[9px] font-bold bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded shrink-0">
                                    Cortesia (R$ 0,00)
                                  </span>
                                ) : ehCrianca ? (
                                  <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded shrink-0">
                                    {idade <= 5 ? 'Grátis' : 'Meia (50%)'}
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded shrink-0">
                                    Inteira
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoverAcompanhante(acomp)}
                                title="Retirar este acompanhante e abater seu valor da reserva"
                                className="text-red-600 hover:text-red-800 px-2 py-0.5 hover:bg-red-50 rounded transition-colors text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Retirar</span>
                              </button>
                            </div>
                          );
                        })}

                        {novosAcompanhantes.map((novoAc) => (
                          <div
                            key={novoAc.tempId}
                            className="flex items-center justify-between p-1.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs"
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <UserPlus className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span className="font-bold text-[#053d1e] truncate">{novoAc.nomecompleto}</span>
                              <span className="text-[9px] font-bold bg-[#053d1e] text-white px-1.5 py-0.5 rounded shrink-0">
                                Novo ({novoAc.categoria})
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoverNovoAcompanhanteTemp(novoAc)}
                              className="text-red-600 hover:text-red-800 px-2 py-0.5 hover:bg-red-50 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <X className="w-3 h-3" />
                              <span>Desfazer</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-[#c1c9bf] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-slate-800">
                      Novo Valor Total da Hospedagem (R$):
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        recalcularTotal(
                          novoAdultos,
                          novoCriancas,
                          novoPacoteId,
                          novaDataEntrada,
                          novaDataSaida,
                          novasIdadesCriancas
                        )
                      }
                      className="text-[11px] font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Recalcular pelo Pacote</span>
                    </button>
                  </div>

                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="R$ 0,00"
                    value={novoValorTotalTexto}
                    onChange={(e) => {
                      const mascarado = aplicarMascaraMoeda(e.target.value);
                      setNovoValorTotalTexto(mascarado);
                      setNovoValorTotal(desformatarMoeda(mascarado));
                      setNovoValorTotalCustomizado(true);
                    }}
                    className="w-full px-3 py-2 text-base bg-slate-50 border border-[#c1c9bf] rounded-lg outline-none focus:border-[#053d1e] font-extrabold text-[#053d1e]"
                  />
                  <p className="text-[10px] text-slate-500">{detalhamentoCalculo}</p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-white p-3.5 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <Coins className="w-4 h-4 text-emerald-700" />
                      Balanço Financeiro Atualizado
                    </span>
                    {diferencaPacote !== 0 && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                          diferencaPacote < 0
                            ? 'text-blue-800 bg-blue-50 border-blue-200'
                            : 'text-amber-800 bg-amber-50 border-amber-200'
                        }`}
                      >
                        {diferencaPacote < 0
                          ? `Redução de ${formatarMoeda(Math.abs(diferencaPacote))}`
                          : `Acréscimo de +${formatarMoeda(diferencaPacote)}`}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Novo Total</span>
                      <span className="font-['Manrope'] font-extrabold text-xs text-slate-900 block mt-0.5">
                        {formatarMoeda(novoValorTotal)}
                      </span>
                    </div>

                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                      <span className="text-[10px] text-emerald-800 block">Sinal / Crédito Mantido</span>
                      <span className="font-['Manrope'] font-extrabold text-xs text-emerald-800 block mt-0.5">
                        {formatarMoeda(valorPagoComComplemento)}
                      </span>
                    </div>

                    <div
                      className={`p-2 rounded-lg border ${
                        saldoRestante > 0
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : saldoRestante < 0
                            ? 'bg-purple-50 border-purple-300 text-purple-900'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      }`}
                    >
                      <span className="text-[10px] block font-semibold">
                        {saldoRestante > 0
                          ? 'Saldo no Check-out'
                          : saldoRestante < 0
                            ? 'Crédito Excedente'
                            : 'Saldo Restante'}
                      </span>
                      <span className="font-['Manrope'] font-extrabold text-xs block mt-0.5">
                        {saldoRestante > 0
                          ? formatarMoeda(saldoRestante)
                          : saldoRestante < 0
                            ? formatarMoeda(Math.abs(saldoRestante))
                            : 'R$ 0,00'}
                      </span>
                    </div>
                  </div>

                  {diferencaPacote > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-2 bg-amber-50/50 p-2.5 rounded-lg">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-700">
                          Receber sinal complementar agora? (Deixe vazio para cobrar tudo no check-out)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPagamentoComplementarRemarcacao(aplicarMascaraMoeda(diferencaPacote * 0.5))
                          }
                          className="text-[10px] font-bold text-[#053d1e] hover:underline cursor-pointer shrink-0 ml-2"
                        >
                          Usar 50% (+{formatarMoeda(diferencaPacote * 0.5)})
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="R$ 0,00 (Pagar no check-out)"
                          value={pagamentoComplementarRemarcacao}
                          onChange={(e) => setPagamentoComplementarRemarcacao(aplicarMascaraMoeda(e.target.value))}
                          className="px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-lg font-bold text-[#053d1e] outline-none"
                        />
                        <select
                          value={formaComplementarRemarcacao}
                          onChange={(e) => setFormaComplementarRemarcacao(e.target.value)}
                          className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-bold text-slate-700 outline-none"
                        >
                          <option value="PIX">PIX</option>
                          <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                          <option value="CARTAO_DEBITO">Cartão de Débito</option>
                          <option value="TRANSFERENCIA">Transferência</option>
                          <option value="DINHEIRO">Dinheiro</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Observações da Reserva:</label>
                  <textarea
                    rows={2}
                    value={novasObservacoes}
                    onChange={(e) => setNovasObservacoes(e.target.value)}
                    placeholder="Informações adicionais da alteração..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#c1c9bf] rounded-lg outline-none focus:border-[#053d1e] text-slate-800"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-emerald-200/60">
                  <button
                    type="button"
                    onClick={() => setRemarcandoDatas(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    disabled={carregando}
                    onClick={handleConfirmarRemarcacao}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#053d1e] hover:bg-[#043017] cursor-pointer shadow-xs disabled:opacity-50 transition-all"
                  >
                    {carregando ? (
                      <LoaderCircle className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>Salvar Alteração & Recalcular Saldo</span>
                  </button>
                </div>
              </div>
            ) : confirmandoSuspencao ? (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-3 animate-in fade-in">
                <div className="flex items-center gap-2 text-amber-950 font-bold text-xs">
                  <PauseCircle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Suspender Reserva & Gerar Crédito</span>
                </div>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  {ehDayUse
                    ? 'Ao suspender o Day Use, a vaga do dia será liberada.'
                    : 'Ao suspender a reserva, o quarto físico será imediatamente liberado.'}{' '}
                  O valor de <strong>{formatarMoeda(valorPagoNum)}</strong> permanecerá salvo como crédito ativo para
                  o hóspede.
                </p>
                <div>
                  <label className="block text-[11px] font-bold text-amber-950 mb-1">
                    Motivo da Suspensão / Observação (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Imprevisto pessoal do cliente / solicitação de adiamento"
                    value={motivoSuspencao}
                    onChange={(e) => setMotivoSuspencao(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-lg outline-none focus:border-amber-600"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmandoSuspencao(false)}
                    className="px-3 py-1.5 rounded-lg border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={carregando}
                    onClick={handleSuspenderCredito}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-amber-800 hover:bg-amber-900 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {carregando ? (
                      <LoaderCircle className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <PauseCircle className="w-3.5 h-3.5" />
                    )}
                    <span>Confirmar Crédito ({formatarMoeda(valorPagoNum)})</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 pt-1">
                <span className="text-xs font-bold text-slate-700 block mb-1">Ações Operacionais Disponíveis:</span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {podeRegistrarPagamento && (
                    <button
                      type="button"
                      onClick={() => {
                        setRegistrandoPagamento(true);
                        setValorNovoPagamento('');
                        setErro(null);
                      }}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-400 bg-[#053d1e] hover:bg-[#043017] text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                    >
                      <CreditCard className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>Registrar Pagamento</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setRemarcandoDatas(true)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                  >
                    <Users className="w-4 h-4 text-[#053d1e] shrink-0" />
                    <span>
                      {statusAtual === 'CREDITO'
                        ? '📅 Remarcar / Reativar'
                        : ehDayUse
                          ? '👥 Alterar Hóspedes / Data'
                          : '👥 Alterar Hóspedes / Datas'}
                    </span>
                  </button>

                  {!ehDayUse && (
                    <button
                      type="button"
                      onClick={() => {
                        onFechar();
                        onAbrirTrocaQuarto(reserva);
                      }}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      <RefreshCw className="w-4 h-4 text-[#053d1e] shrink-0" />
                      <span>🔄 Trocar Quarto</span>
                    </button>
                  )}

                  {statusAtual !== 'CREDITO' && (
                    <button
                      type="button"
                      onClick={() => setConfirmandoSuspencao(true)}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      <PauseCircle className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>⏸️ Suspender (Crédito)</span>
                    </button>
                  )}

                  {podeCheckin && (
                    <button
                      type="button"
                      disabled={carregando}
                      onClick={handleCheckin}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-950 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      <LogIn className="w-4 h-4 text-blue-700 shrink-0" />
                      <span>Realizar Check-in</span>
                    </button>
                  )}

                  {estaHospedado && (
                    <button
                      type="button"
                      onClick={handleCheckout}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      <LogOut className="w-4 h-4 text-white shrink-0" />
                      <span>Ir para Check-out</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={carregando}
                    onClick={handleCancelar}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-900 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                  >
                    <Ban className="w-4 h-4 text-red-700 shrink-0" />
                    <span>Cancelar Reserva</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onFechar}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      </div>

      {detalhesErroModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl border border-rose-300 space-y-3">
            <div className="flex items-center justify-between border-b border-rose-100 pb-2">
              <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>Erro de Validação da API (.NET 8)</span>
              </div>
              <button
                type="button"
                onClick={() => setDetalhesErroModal(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">O backend rejeitou a requisição. Os campos com erro foram:</p>

            <div className="max-h-60 overflow-y-auto bg-slate-900 text-emerald-400 p-3 rounded-xl font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
              {detalhesErroModal}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={copiarErroParaClipboard}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {erroCopiado ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{erroCopiado ? 'Copiado para Clipboard!' : 'Copiar JSON do Erro'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDetalhesErroModal(null)}
                className="px-4 py-1.5 rounded-lg bg-[#053d1e] text-white text-xs font-bold hover:bg-[#043017] cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};