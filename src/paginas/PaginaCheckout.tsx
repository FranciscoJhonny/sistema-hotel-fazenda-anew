import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  CreditCard,
  DollarSign,
  Layers,
  LoaderCircle,
  LogOut,
  Minus,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Search,
  Split,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { ModalConfirmacao } from '../componentes/comuns/ModalConfirmacao';
import { SelectBuscaProduto } from '../componentes/comuns/SelectBuscaProduto';
import { useHotel } from '../contextos/ContextoHotel';
import { pagamentoService, reservaService } from '../servicos/api';
import { FormaPagamento } from '../tipos';
import {
  aplicarMascaraMoeda,
  desformatarMoeda,
  formatarData,
  formatarHorarioParaTimeSpan,
  formatarMoeda,
  obterDataHoraAtualLocal,
} from '../utilitarios/formatadores';

const TAXA_CARTAO_PARCELADO = 65.0; // Taxa de máquina para 2x ou 3x

const getVal = (obj: any, campoMin: string, campoCamel: string): any => {
  if (!obj) return undefined;
  return obj[campoMin] !== undefined ? obj[campoMin] : obj[campoCamel];
};

const extrairDataIso = (valor: any): string => {
  if (!valor) return '';
  return String(valor).slice(0, 10);
};

const normalizarDataIsoUtc = (valor: any): string => {
  if (!valor) return new Date().toISOString();
  const str = String(valor).trim();
  const dt = new Date(str.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(str) ? str : `${str}Z`);
  return isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();
};

const obterDataHojeLocal = (): string => {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
};

export type LinhaPagamento = {
  id: string;
  descricao: string;
  valor: number;
  formaPagamento: FormaPagamento;
  parcelas: number; // 1, 2 ou 3 (apenas se CARTAO_CREDITO)
  tipoLancamento: 'SALDO_RESERVA' | 'CONSUMO_EXTRA';
};

type ConsumoPendente = {
  produtoId: string;
  quantidade: number;
};

export const PaginaCheckout: React.FC = () => {
  const {
    reservas,
    produtos,
    consumosExtras,
    hospedes,
    quartos,
    criarConsumoExtra,
    atualizarConsumoExtra,
    excluirConsumoExtra,
    realizarCheckout,
    recarregarDados,
    usuarioAtual,
  } = useHotel();

  const [busca, setBusca] = useState<string>('');
  const [reservaSelecionada, setReservaSelecionada] = useState<any | null>(null);
  const [observacoesCheckout, setObservacoesCheckout] = useState<string>('');
  const [checkoutRealizadoEm, setCheckoutRealizadoEm] = useState<string>(obterDataHoraAtualLocal());

  useEffect(() => {
    if (reservaSelecionada) {
      setCheckoutRealizadoEm(obterDataHoraAtualLocal());
    }
  }, [reservaSelecionada]);

  const [feedbackErro, setFeedbackErro] = useState<string | null>(null);
  const [feedbackSucesso, setFeedbackSucesso] = useState<string | null>(null);

  const [modalConsumoAberta, setModalConsumoAberta] = useState(false);
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState('');
  const [quantidadeConsumo, setQuantidadeConsumo] = useState(1);
  const [salvandoConsumo, setSalvandoConsumo] = useState(false);
  const [consumosPendentes, setConsumosPendentes] = useState<ConsumoPendente[]>([]);

  // Estados para edição e exclusão de consumos já lançados na conta
  const [consumoEditandoId, setConsumoEditandoId] = useState<number | null>(null);
  const [quantidadeEditando, setQuantidadeEditando] = useState<number>(1);
  const [atualizandoConsumoId, setAtualizandoConsumoId] = useState<number | null>(null);
  const [consumoParaExcluir, setConsumoParaExcluir] = useState<any | null>(null);
  const [excluindoConsumo, setExcluindoConsumo] = useState(false);

  const [linhasPagamento, setLinhasPagamento] = useState<LinhaPagamento[]>([]);

  const [modalDividirAberta, setModalDividirAberta] = useState(false);
  const [tipoAlvoDivisao, setTipoAlvoDivisao] = useState<'TUDO' | 'HOSPEDAGEM' | 'CONSUMOS'>('TUDO');
  const [qtdPessoasDivisao, setQtdPessoasDivisao] = useState(2);
  const [modalContaZeradaAberta, setModalContaZeradaAberta] = useState(false);

  const [processandoCheckout, setProcessandoCheckout] = useState(false);
  const [comprovanteCheckout, setComprovanteCheckout] = useState<{
    reserva: any;
    consumoExtra: number;
    totalPago: number;
    taxasAdicionais: number;
    pagamentoParcial?: boolean;
    saldoRestante?: number;
    observacoesCheckout?: string;
  } | null>(null);

  const dataHojeStr = obterDataHojeLocal();

  // Mapas O(1) para hóspedes, quartos e produtos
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

  const produtosMap = useMemo(() => {
    const map = new Map<string, any>();
    (produtos || []).forEach((p: any) => {
      map.set(String(getVal(p, 'produtoid', 'produtoId')), p);
    });
    return map;
  }, [produtos]);

  // Agrupa consumos ativos por reservaid em uma única passada O(N)
  const consumosPorReservaMap = useMemo(() => {
    const map = new Map<number, any[]>();
    (consumosExtras || []).forEach((c: any) => {
      const cAtivo = getVal(c, 'ativo', 'ativo') !== false;
      if (!cAtivo) return;
      const rId = Number(getVal(c, 'reservaid', 'reservaId'));
      const qtdNorm = Math.max(1, Number(getVal(c, 'quantidade', 'quantidade') || 1));
      const totalNorm = Number(getVal(c, 'valortotal', 'valorTotal') || 0);
      const unitRaw = Number(getVal(c, 'valorunitario', 'valorUnitario') || 0);
      const unitNorm = unitRaw > 0 ? unitRaw : Number((totalNorm / qtdNorm).toFixed(2));
      const normalizado = {
        ...c,
        consumoid: Number(getVal(c, 'consumoid', 'consumoId')),
        reservaid: rId,
        valortotal: totalNorm,
        valorunitario: unitNorm,
        quantidade: qtdNorm,
        categoria: getVal(c, 'categoria', 'categoria') || 'CONSUMO',
        descricao: getVal(c, 'descricao', 'descricao') || '',
        dataconsumo: getVal(c, 'dataconsumo', 'dataConsumo') || getVal(c, 'data_consumo', 'dataConsumo'),
        observacoes: getVal(c, 'observacoes', 'observacoes') ?? null,
        produtoid: getVal(c, 'produtoid', 'produtoId'),
        produtonome: getVal(c, 'produtonome', 'produtoNome') || c.descricao,
      };
      const lista = map.get(rId);
      if (lista) lista.push(normalizado);
      else map.set(rId, [normalizado]);
    });
    return map;
  }, [consumosExtras]);

  // Filtra apenas HOSPEDADO antes de normalizar e usa lookups O(1)
  const reservasHospedadas = useMemo(() => {
    return (reservas || [])
      .filter((r: any) => String(getVal(r, 'statusreserva', 'statusReserva') || '').toUpperCase() === 'HOSPEDADO')
      .map((r: any) => {
        const hospedeId = Number(getVal(r, 'hospedeid', 'hospedeId'));
        const quartoId = Number(getVal(r, 'quartoid', 'quartoId'));
        const hospedeObj = hospedesMap.get(hospedeId);
        const quartoObj = quartosMap.get(quartoId);

        const nomeHospede =
          getVal(r, 'hospedenome', 'hospedeNome') ||
          hospedeObj?.nomecompleto ||
          `Hóspede #${hospedeId}`;

        const numQuarto =
          getVal(r, 'quartonumero', 'quartoNumero') ||
          quartoObj?.numero ||
          quartoObj?.codigoidentificador ||
          '';

        const codQuarto =
          getVal(r, 'quartocodigo', 'quartoCodigo') ||
          quartoObj?.codigoidentificador ||
          quartoObj?.numero ||
          '';

        const catQuarto =
          getVal(r, 'quartocategoria', 'quartoCategoria') ||
          quartoObj?.categoria ||
          '';

        return {
          ...r,
          reservaid: Number(getVal(r, 'reservaid', 'reservaId')),
          codigo: getVal(r, 'codigo', 'codigo') || '',
          dataentrada: extrairDataIso(getVal(r, 'dataentrada', 'dataEntrada')),
          datasaida: extrairDataIso(getVal(r, 'datasaida', 'dataSaida')),
          statusreserva: 'HOSPEDADO',
          formapagamento: getVal(r, 'formapagamento', 'formaPagamento') || 'PIX',
          valortotal: Number(getVal(r, 'valortotal', 'valorTotal') || 0),
          valorpago: Number(getVal(r, 'valorpago', 'valorPago') || 0),
          saldo: Number(getVal(r, 'saldo', 'saldo') || 0),
          hospedenome: nomeHospede,
          quartonumero: numQuarto,
          quartocodigo: codQuarto,
          quartocategoria: catQuarto,
          observacoes_checkout: getVal(r, 'observacoes_checkout', 'observacoesCheckout') || '',
        };
      });
  }, [reservas, hospedesMap, quartosMap]);

  const reservasFiltradas = useMemo(() => {
    let lista = reservasHospedadas;
    if (busca.trim()) {
      const termo = busca.toLowerCase();
      lista = lista.filter((r: any) => {
        return (
          (r.hospedenome || '').toLowerCase().includes(termo) ||
          (r.codigo || '').toLowerCase().includes(termo) ||
          String(r.quartonumero || '').toLowerCase().includes(termo) ||
          String(r.quartocodigo || '').toLowerCase().includes(termo)
        );
      });
    }

    return [...lista].sort((a: any, b: any) => {
      const aPrioridade = a.datasaida <= dataHojeStr ? 0 : 1;
      const bPrioridade = b.datasaida <= dataHojeStr ? 0 : 1;
      if (aPrioridade !== bPrioridade) {
        return aPrioridade - bPrioridade;
      }
      return String(a.datasaida).localeCompare(String(b.datasaida));
    });
  }, [reservasHospedadas, busca, dataHojeStr]);

  const consumosDaReserva = useMemo(() => {
    if (!reservaSelecionada) return [];
    return consumosPorReservaMap.get(Number(reservaSelecionada.reservaid)) || [];
  }, [reservaSelecionada, consumosPorReservaMap]);

  const totalConsumosJaSalvos = useMemo(() => {
    return consumosDaReserva.reduce((total: number, consumo: any) => total + Number(consumo.valortotal || 0), 0);
  }, [consumosDaReserva]);

  const totalConsumosPendentes = useMemo(() => {
    return consumosPendentes.reduce((total, consumo) => {
      const produto = produtosMap.get(consumo.produtoId);
      const preco = Number(getVal(produto, 'preco', 'preco') || 0);
      return total + preco * consumo.quantidade;
    }, 0);
  }, [consumosPendentes, produtosMap]);

  const totalConsumosDaConta = totalConsumosJaSalvos + totalConsumosPendentes;
  const saldoHospedagem = reservaSelecionada ? Number(reservaSelecionada.saldo || 0) : 0;

  const totalTaxasParcelamento = useMemo(() => {
    return linhasPagamento.reduce((acc, l) => {
      if (l.formaPagamento === 'CARTAO_CREDITO' && (l.parcelas === 2 || l.parcelas === 3)) {
        return acc + TAXA_CARTAO_PARCELADO;
      }
      return acc;
    }, 0);
  }, [linhasPagamento]);

  const totalAcobrar = useMemo(() => {
    if (!reservaSelecionada) return 0;
    return Number((saldoHospedagem + totalConsumosDaConta + totalTaxasParcelamento).toFixed(2));
  }, [reservaSelecionada, saldoHospedagem, totalConsumosDaConta, totalTaxasParcelamento]);

  const totalInformado = useMemo(() => {
    return Number(
      linhasPagamento
        .reduce((acc, l) => {
          let valorLinha = Number(l.valor) || 0;
          if (l.formaPagamento === 'CARTAO_CREDITO' && (l.parcelas === 2 || l.parcelas === 3)) {
            valorLinha += TAXA_CARTAO_PARCELADO;
          }
          return acc + valorLinha;
        }, 0)
        .toFixed(2)
    );
  }, [linhasPagamento]);

  const saldoRestante = useMemo(() => {
    return Number((totalAcobrar - totalInformado).toFixed(2));
  }, [totalAcobrar, totalInformado]);

  useEffect(() => {
    if (reservaSelecionada) {
      cenarioJuntarTudo(reservaSelecionada, totalConsumosDaConta);
    } else {
      setLinhasPagamento([]);
    }
  }, [reservaSelecionada?.reservaid]);

  // ================= CENÁRIOS RÁPIDOS ================= //

  const cenarioJuntarTudo = (reserva: any, consumos: number) => {
    const total = Number((Number(reserva.saldo || 0) + consumos).toFixed(2));
    setLinhasPagamento([
      {
        id: `pag-total-${Date.now()}`,
        descricao: total <= 0 ? 'Conta Quitada na Reserva (R$ 0,00)' : 'Conta Total (Hospedagem + Consumos)',
        valor: total,
        formaPagamento: (reserva.formapagamento as FormaPagamento) || 'PIX',
        parcelas: 1,
        tipoLancamento: 'SALDO_RESERVA',
      },
    ]);
  };

  const cenarioSepararConta = () => {
    if (!reservaSelecionada) return;
    const novasLinhas: LinhaPagamento[] = [];

    if (saldoHospedagem > 0) {
      novasLinhas.push({
        id: `pag-hosp-${Date.now()}-1`,
        descricao: 'Saldo Restante da Hospedagem',
        valor: saldoHospedagem,
        formaPagamento: 'PIX',
        parcelas: 1,
        tipoLancamento: 'SALDO_RESERVA',
      });
    }

    if (totalConsumosDaConta > 0) {
      novasLinhas.push({
        id: `pag-cons-${Date.now()}-2`,
        descricao: 'Consumos do Bar e Lojinha',
        valor: totalConsumosDaConta,
        formaPagamento: 'PIX',
        parcelas: 1,
        tipoLancamento: 'CONSUMO_EXTRA',
      });
    }

    if (novasLinhas.length === 0) {
      novasLinhas.push({
        id: `pag-vazio-${Date.now()}`,
        descricao: 'Quitação da Conta',
        valor: 0,
        formaPagamento: 'PIX',
        parcelas: 1,
        tipoLancamento: 'SALDO_RESERVA',
      });
    }

    setLinhasPagamento(novasLinhas);
  };

  const handleAplicarDivisao = () => {
    if (!reservaSelecionada || qtdPessoasDivisao < 1) return;

    let valorTotal = 0;
    let descPrefixo = '';
    let tipoLanc: 'SALDO_RESERVA' | 'CONSUMO_EXTRA' = 'SALDO_RESERVA';

    if (tipoAlvoDivisao === 'TUDO') {
      valorTotal = saldoHospedagem + totalConsumosDaConta;
      descPrefixo = 'Hóspede';
      tipoLanc = 'SALDO_RESERVA';
    } else if (tipoAlvoDivisao === 'HOSPEDAGEM') {
      valorTotal = saldoHospedagem;
      descPrefixo = 'Hospedagem - Hóspede';
      tipoLanc = 'SALDO_RESERVA';
    } else {
      valorTotal = totalConsumosDaConta;
      descPrefixo = 'Bar/Lojinha - Hóspede';
      tipoLanc = 'CONSUMO_EXTRA';
    }

    if (valorTotal <= 0) {
      setFeedbackErro('Não há valor a ser dividido para a opção escolhida.');
      setModalDividirAberta(false);
      return;
    }

    const valorBase = Math.floor((valorTotal / qtdPessoasDivisao) * 100) / 100;
    const resto = Number((valorTotal - valorBase * qtdPessoasDivisao).toFixed(2));

    const linhasGeradas: LinhaPagamento[] = [];
    for (let i = 1; i <= qtdPessoasDivisao; i++) {
      const valorLinha = i === qtdPessoasDivisao ? Number((valorBase + resto).toFixed(2)) : valorBase;
      linhasGeradas.push({
        id: `pag-div-${Date.now()}-${i}`,
        descricao: `${descPrefixo} ${i}`,
        valor: valorLinha,
        formaPagamento: 'PIX',
        parcelas: 1,
        tipoLancamento: tipoLanc,
      });
    }
    if (tipoAlvoDivisao === 'HOSPEDAGEM' && totalConsumosDaConta > 0) {
      linhasGeradas.push({
        id: `pag-cons-restante-${Date.now()}`,
        descricao: 'Consumos Bar/Lojinha (Total)',
        valor: totalConsumosDaConta,
        formaPagamento: 'PIX',
        parcelas: 1,
        tipoLancamento: 'CONSUMO_EXTRA',
      });
    } else if (tipoAlvoDivisao === 'CONSUMOS' && saldoHospedagem > 0) {
      linhasGeradas.unshift({
        id: `pag-hosp-restante-${Date.now()}`,
        descricao: 'Saldo Hospedagem (Total)',
        valor: saldoHospedagem,
        formaPagamento: 'PIX',
        parcelas: 1,
        tipoLancamento: 'SALDO_RESERVA',
      });
    }

    setLinhasPagamento(linhasGeradas);
    setModalDividirAberta(false);
  };

  // ================= MANIPULAÇÃO DE LINHAS ================= //

  const handleAdicionarLinha = () => {
    const restante = Math.max(0, saldoRestante);
    setLinhasPagamento((prev) => [
      ...prev,
      {
        id: `pag-add-${Date.now()}`,
        descricao: `Pagador ${prev.length + 1}`,
        valor: restante,
        formaPagamento: 'PIX',
        parcelas: 1,
        tipoLancamento: 'SALDO_RESERVA',
      },
    ]);
  };

  const handleRemoverLinha = (id: string) => {
    if (linhasPagamento.length <= 1) {
      setFeedbackErro('Mantenha ao menos uma forma de pagamento.');
      setTimeout(() => setFeedbackErro(null), 3000);
      return;
    }
    setLinhasPagamento((prev) => prev.filter((l) => l.id !== id));
  };

  const handleAtualizarLinha = (id: string, campo: keyof LinhaPagamento, valor: any) => {
    setLinhasPagamento((prev) =>
      prev.map((linha) => {
        if (linha.id !== id) return linha;
        const atualizada = { ...linha, [campo]: valor };
        if (campo === 'formaPagamento' && valor !== 'CARTAO_CREDITO') {
          atualizada.parcelas = 1;
        }
        return atualizada;
      })
    );
  };

  // ================= EFETIVAÇÃO DO CHECKOUT ================= //

  const handleProcessarCheckout = async (eLiquidacaoTotal: boolean, bypassContaZerada: boolean = false) => {
    if (!reservaSelecionada) return;
    setFeedbackErro(null);

    if (eLiquidacaoTotal && totalAcobrar <= 0.01 && !bypassContaZerada) {
      setModalContaZeradaAberta(true);
      return;
    }

    if (totalAcobrar > 0.01) {
      if (linhasPagamento.length === 0) {
        setFeedbackErro('Adicione ao menos uma forma de pagamento.');
        return;
      }

      const existeInvalido = linhasPagamento.some((l) => Number(l.valor) <= 0);
      if (existeInvalido) {
        setFeedbackErro('Todos os lançamentos devem ter valor superior a R$ 0,00.');
        return;
      }

      if (totalInformado > totalAcobrar + 0.01) {
        setFeedbackErro(
          `O total informado (${formatarMoeda(totalInformado)}) ultrapassa o valor da conta (${formatarMoeda(
            totalAcobrar
          )}).`
        );
        return;
      }

      if (eLiquidacaoTotal && Math.abs(saldoRestante) > 0.01) {
        setFeedbackErro(
          `Para finalizar o check-out e liberar o quarto, o valor total deve bater exatamente com a conta. Faltam ${formatarMoeda(
            saldoRestante
          )}.`
        );
        return;
      }
    }

    setProcessandoCheckout(true);

    try {
      if (consumosPendentes.length > 0) {
        setSalvandoConsumo(true);
        const resConsumos = await salvarConsumosPendentes(reservaSelecionada);
        setSalvandoConsumo(false);
        if (!resConsumos.sucesso) {
          setFeedbackErro(resConsumos.mensagem);
          setProcessandoCheckout(false);
          return;
        }
      }

      const agora = new Date().toISOString();

      const pagamentosParaSalvar = linhasPagamento
        .filter((l) => Number(l.valor) > 0)
        .map((l) => {
          const taxa =
            l.formaPagamento === 'CARTAO_CREDITO' && (l.parcelas === 2 || l.parcelas === 3)
              ? TAXA_CARTAO_PARCELADO
              : 0;
          return {
            valor: Number(l.valor) + taxa,
            formapagamento: l.formaPagamento,
            tipolancamento: l.tipoLancamento,
          };
        });

      const dataHoraLocal = checkoutRealizadoEm
        ? checkoutRealizadoEm.length === 16
          ? `${checkoutRealizadoEm}:00`
          : checkoutRealizadoEm
        : obterDataHoraAtualLocal() + ':00';

      if (eLiquidacaoTotal) {
        const res = await realizarCheckout(
          reservaSelecionada.reservaid,
          pagamentosParaSalvar,
          observacoesCheckout,
          { checkoutrealizadoem: dataHoraLocal }
        );

        if (res.sucesso) {
          setFeedbackSucesso(res.mensagem);
          setComprovanteCheckout({
            reserva: {
              ...reservaSelecionada,
              observacoes_checkout: observacoesCheckout,
              checkoutrealizadoem: dataHoraLocal,
            },
            consumoExtra: totalConsumosDaConta,
            taxasAdicionais: totalTaxasParcelamento,
            totalPago: totalAcobrar,
            pagamentoParcial: false,
            observacoesCheckout: observacoesCheckout,
          });
          setReservaSelecionada(null);
          setObservacoesCheckout('');
          setCheckoutRealizadoEm(obterDataHoraAtualLocal());
          setLinhasPagamento([]);
          setConsumosPendentes([]);
          setModalContaZeradaAberta(false);
          setTimeout(() => setFeedbackSucesso(null), 4000);
        } else {
          setFeedbackErro(res.mensagem);
        }
      } else {
        const registrosPagamento = linhasPagamento.map((l) => {
          const taxa =
            l.formaPagamento === 'CARTAO_CREDITO' && (l.parcelas === 2 || l.parcelas === 3)
              ? TAXA_CARTAO_PARCELADO
              : 0;
          return {
            reservaid: Number(reservaSelecionada.reservaid),
            valor: Number(l.valor) + taxa,
            formapagamento: l.formaPagamento,
            tipolancamento: l.tipoLancamento,
            status: 'PAGO' as const,
            datapagamento: agora,
            ativo: true,
            usuarioinclusao: usuarioAtual?.usuarioid,
            datainclusao: agora,
            usuariooperacao: usuarioAtual?.usuarioid,
            dataoperacao: agora,
            naturezaoperacao: 'INSERT',
          };
        });

        for (const p of registrosPagamento) {
          const resPag = await pagamentoService.criar(p);
          if (!resPag.sucesso) {
            setFeedbackErro(`Erro ao gravar pagamento: ${resPag.erro}`);
            setProcessandoCheckout(false);
            return;
          }
        }

        const novoValorPago = Number((Number(reservaSelecionada.valorpago || 0) + totalInformado).toFixed(2));
        const novoSaldo = Number(Math.max(0, Number(reservaSelecionada.saldo || 0) - totalInformado).toFixed(2));

        const idQuarto = Number(getVal(reservaSelecionada, 'quartoid', 'quartoId') || 0);
        const idHospede = Number(getVal(reservaSelecionada, 'hospedeid', 'hospedeId') || 0);
        const codReserva = String(getVal(reservaSelecionada, 'codigo', 'codigo') || `RES-${reservaSelecionada.reservaid}`).trim();

        const horaChegada = formatarHorarioParaTimeSpan(getVal(reservaSelecionada, 'horarioprevistochegada', 'horarioPrevistoChegada') || '09:00');
        const horaSaida = formatarHorarioParaTimeSpan(getVal(reservaSelecionada, 'horarioprevistosaida', 'horarioPrevistoSaida') || '15:00');

        const updatePayload: any = {
          reservaId: Number(reservaSelecionada.reservaid),
          codigo: codReserva,
          quartoId: idQuarto,
          hospedeId: idHospede,
          cadastroId: getVal(reservaSelecionada, 'cadastroid', 'cadastroId') ? Number(getVal(reservaSelecionada, 'cadastroid', 'cadastroId')) : null,
          pacoteId: getVal(reservaSelecionada, 'pacoteid', 'pacoteId') ? Number(getVal(reservaSelecionada, 'pacoteid', 'pacoteId')) : null,
          dataEntrada: getVal(reservaSelecionada, 'dataentrada', 'dataEntrada'),
          dataSaida: getVal(reservaSelecionada, 'datasaida', 'dataSaida'),
          dataReserva: getVal(reservaSelecionada, 'datareserva', 'dataReserva') || getVal(reservaSelecionada, 'dataentrada', 'dataEntrada'),
          statusReserva: 'HOSPEDADO',
          tipoAtendimento: getVal(reservaSelecionada, 'tipoatendimento', 'tipoAtendimento') || 'HOSPEDAGEM',
          adultos: Number(getVal(reservaSelecionada, 'adultos', 'adultos') || 1),
          criancas: Number(getVal(reservaSelecionada, 'criancas', 'criancas') || 0),
          valorDiaria: Number(getVal(reservaSelecionada, 'valordiaria', 'valorDiaria') || 0),
          valorTotal: Number(reservaSelecionada.valortotal || 0),
          valorPago: novoValorPago,
          saldo: novoSaldo,
          formaPagamento: getVal(reservaSelecionada, 'formapagamento', 'formaPagamento') || 'PIX',
          statusPagamento: 'PARCIAL',
          observacoes: getVal(reservaSelecionada, 'observacoes', 'observacoes') || '',
          observacoesCheckout: observacoesCheckout || (getVal(reservaSelecionada, 'observacoes_checkout', 'observacoesCheckout') || ''),
          horarioPrevistoChegada: horaChegada ?? '09:00:00',
          horarioPrevistoSaida: horaSaida ?? '15:00:00',
          checkinRealizadoEm: getVal(reservaSelecionada, 'checkinrealizadoem', 'checkinRealizadoEm') || null,
          checkinUsuarioId: getVal(reservaSelecionada, 'checkinusuarioid', 'checkinUsuarioId') || null,
          ativo: true,
        };

        const resUpdate = await reservaService.atualizar(reservaSelecionada.reservaid, updatePayload);

        if (!resUpdate.sucesso) {
          setFeedbackErro(`Erro ao atualizar saldo: ${resUpdate.erro}`);
        } else {
          setFeedbackSucesso(
            `Pagamento de ${formatarMoeda(totalInformado)} registrado! Saldo restante: ${formatarMoeda(novoSaldo)}`
          );
          await recarregarDados(true);

          const reservaAtualizada = {
            ...reservaSelecionada,
            valorpago: novoValorPago,
            saldo: novoSaldo,
            statuspagamento: 'PARCIAL' as const,
            observacoes_checkout: observacoesCheckout,
          };
          setReservaSelecionada(reservaAtualizada);
          cenarioJuntarTudo(reservaAtualizada, totalConsumosDaConta);

          setTimeout(() => setFeedbackSucesso(null), 4000);
        }
      }
    } catch (err: any) {
      setFeedbackErro(`Erro ao processar: ${err.message}`);
    } finally {
      setProcessandoCheckout(false);
    }
  };

  // ================= MODAL DE CONSUMOS EXTRAS ================= //

  const produtoSelecionado = produtoSelecionadoId ? produtosMap.get(produtoSelecionadoId) : undefined;

  const abrirModalConsumo = () => {
    setProdutoSelecionadoId('');
    setQuantidadeConsumo(1);
    setModalConsumoAberta(true);
  };

  const adicionarConsumoPendente = () => {
    const pId = String(getVal(produtoSelecionado, 'produtoid', 'produtoId'));
    const quantidadePendente = consumosPendentes
      .filter((consumo) => consumo.produtoId === pId)
      .reduce((total, consumo) => total + consumo.quantidade, 0);

    const estoqueDisponivel = Number(getVal(produtoSelecionado, 'estoque', 'estoque') || 0);

    if (!produtoSelecionado) {
      setFeedbackErro('Selecione um produto válido.');
      return;
    }
    if (quantidadeConsumo <= 0) {
      setFeedbackErro('A quantidade deve ser maior que zero.');
      return;
    }
    if (quantidadePendente + quantidadeConsumo > estoqueDisponivel) {
      setFeedbackErro(`Estoque insuficiente. Disponível: ${estoqueDisponivel}`);
      return;
    }

    setConsumosPendentes((atuais) => [
      ...atuais,
      {
        produtoId: pId,
        quantidade: quantidadeConsumo,
      },
    ]);
    setProdutoSelecionadoId('');
    setQuantidadeConsumo(1);
    setFeedbackErro(null);
  };

  const removerConsumoPendente = (indice: number) => {
    setConsumosPendentes((atuais) => atuais.filter((_, posicao) => posicao !== indice));
  };

  // Sincroniza a linha de pagamento padrão após alteração/exclusão de consumo
  const sincronizarPagamentosComNovosConsumos = (novoTotalConsumos: number) => {
    if (!reservaSelecionada) return;
    setLinhasPagamento((prev) => {
      if (prev.length === 1 && prev[0].tipoLancamento === 'SALDO_RESERVA' && prev[0].id.startsWith('pag-total-')) {
        const novoTotal = Number((Number(reservaSelecionada.saldo || 0) + novoTotalConsumos).toFixed(2));
        return [
          {
            ...prev[0],
            descricao: novoTotal <= 0 ? 'Conta Quitada na Reserva (R$ 0,00)' : 'Conta Total (Hospedagem + Consumos)',
            valor: novoTotal,
          },
        ];
      }
      // Se estiver no cenário "Pagar Separado" com uma única linha de consumo extra, atualiza ou remove
      const linhasConsumo = prev.filter((l) => l.tipoLancamento === 'CONSUMO_EXTRA' && l.id.startsWith('pag-cons-'));
      if (linhasConsumo.length === 1) {
        if (novoTotalConsumos <= 0 && prev.length > 1) {
          return prev.filter((l) => l.id !== linhasConsumo[0].id);
        }
        return prev.map((l) =>
          l.id === linhasConsumo[0].id ? { ...l, valor: Number(novoTotalConsumos.toFixed(2)) } : l
        );
      }
      return prev;
    });
  };

  const iniciarEdicaoConsumo = (consumo: any) => {
    setFeedbackErro(null);
    setConsumoEditandoId(consumo.consumoid);
    setQuantidadeEditando(Math.max(1, Number(consumo.quantidade || 1)));
  };

  const cancelarEdicaoConsumo = () => {
    setConsumoEditandoId(null);
    setQuantidadeEditando(1);
  };

  const salvarEdicaoQuantidadeConsumo = async (consumo: any) => {
    const idReal = Number(consumo.consumoid);
    if (!Number.isFinite(idReal) || idReal <= 0) {
      setFeedbackErro('Não foi possível identificar o ID deste consumo para atualização.');
      return;
    }

    const novaQtd = Math.floor(Number(quantidadeEditando));
    if (!Number.isFinite(novaQtd) || novaQtd < 1) {
      setFeedbackErro('A quantidade deve ser de no mínimo 1.');
      return;
    }

    const valorUnitario = Number(consumo.valorunitario || 0);
    if (valorUnitario <= 0) {
      setFeedbackErro('Valor unitário inválido para recalcular o consumo.');
      return;
    }

    const diferencaTotal = Number(((novaQtd - Number(consumo.quantidade || 1)) * valorUnitario).toFixed(2));
    const novoTotalConsumos = Number(Math.max(0, totalConsumosDaConta + diferencaTotal).toFixed(2));

    setFeedbackErro(null);
    setAtualizandoConsumoId(idReal);
    try {
      const res = await atualizarConsumoExtra(idReal, {
        reservaid: Number(consumo.reservaid || reservaSelecionada?.reservaid),
        produtoid: consumo.produtoid ? Number(consumo.produtoid) : null,
        descricao: consumo.descricao || consumo.produtonome || 'Consumo Extra',
        categoria: consumo.categoria || 'CONSUMO',
        quantidade: novaQtd,
        valorunitario: valorUnitario,
        valortotal: Number((novaQtd * valorUnitario).toFixed(2)),
        dataconsumo: normalizarDataIsoUtc(consumo.dataconsumo),
        observacoes: consumo.observacoes ?? null,
      });

      if (!res.sucesso) {
        setFeedbackErro(res.mensagem || 'Não foi possível atualizar a quantidade do consumo.');
        return;
      }

      sincronizarPagamentosComNovosConsumos(novoTotalConsumos);
      setConsumoEditandoId(null);
      setFeedbackSucesso(
        `Quantidade de "${consumo.produtonome || consumo.descricao}" atualizada para ${novaQtd}x (${formatarMoeda(novaQtd * valorUnitario)}).`
      );
      setTimeout(() => setFeedbackSucesso(null), 4000);
      await recarregarDados(true);
    } finally {
      setAtualizandoConsumoId(null);
    }
  };

  const confirmarExclusaoConsumo = async () => {
    if (!consumoParaExcluir || excluindoConsumo) return;

    const idReal = Number(consumoParaExcluir.consumoid);
    if (!Number.isFinite(idReal) || idReal <= 0) {
      setFeedbackErro('Não foi possível identificar o ID deste consumo para exclusão.');
      setConsumoParaExcluir(null);
      return;
    }

    const nomeItem = consumoParaExcluir.produtonome || consumoParaExcluir.descricao || 'Consumo';
    const valorRemovido = Number(consumoParaExcluir.valortotal || 0);
    const novoTotalConsumos = Number(Math.max(0, totalConsumosDaConta - valorRemovido).toFixed(2));

    setFeedbackErro(null);
    setExcluindoConsumo(true);
    try {
      const res = await excluirConsumoExtra(idReal);
      if (!res.sucesso) {
        setFeedbackErro(res.mensagem || 'Não foi possível excluir o consumo da conta.');
        return;
      }

      if (consumoEditandoId === idReal) {
        cancelarEdicaoConsumo();
      }
      sincronizarPagamentosComNovosConsumos(novoTotalConsumos);
      setConsumoParaExcluir(null);
      setFeedbackSucesso(
        `Consumo "${nomeItem}" (${formatarMoeda(valorRemovido)}) excluído da conta com sucesso.`
      );
      setTimeout(() => setFeedbackSucesso(null), 4000);
      await recarregarDados(true);
    } finally {
      setExcluindoConsumo(false);
    }
  };

  const salvarConsumosPendentes = async (reserva: any): Promise<{ sucesso: boolean; mensagem: string }> => {
    let mensagemErro = '';
    try {
      for (const consumo of consumosPendentes) {
        const produto = produtosMap.get(consumo.produtoId);
        if (!produto) {
          mensagemErro = `Produto não encontrado: ${consumo.produtoId}`;
          break;
        }

        const valorUnitario = Number(getVal(produto, 'preco', 'preco')) || 0;
        const quantidade = Number(consumo.quantidade) || 0;
        const valorTotal = valorUnitario * quantidade;

        const resultado = await criarConsumoExtra({
          reservaid: reserva.reservaid,
          produtoid: getVal(produto, 'produtoid', 'produtoId'),
          quantidade,
          valorunitario: valorUnitario,
          valortotal: valorTotal,
          dataconsumo: new Date().toISOString(),
          categoria: produto.categoria,
          descricao: produto.nome,
        });

        if (!resultado.sucesso) {
          mensagemErro = `Erro ao salvar "${produto.nome}": ${resultado.mensagem}`;
          break;
        }
      }
    } catch (error: any) {
      mensagemErro = error?.message || 'Falha ao gravar consumos.';
    }

    if (mensagemErro) return { sucesso: false, mensagem: mensagemErro };
    setConsumosPendentes([]);
    return { sucesso: true, mensagem: 'Consumos adicionados com sucesso.' };
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabeçalho */}
      <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-['Manrope'] text-xl font-bold text-[#191c1d]">
              Balcão de Check-out & Acerto de Contas
            </h1>
            <span className="text-xs font-bold text-[#ba1a1a] bg-[#ffdad6] px-2.5 py-0.5 rounded-full border border-[#f1a9a3]">
              {reservasHospedadas.length} Hóspedes Presentes
            </span>
          </div>
          <p className="text-xs text-[#717971] mt-1">
            Conferência de consumos (Bar e Lojinha), divisão flexível de pagamentos e liberação imediata de quartos.
          </p>
        </div>
        <div className="text-right">
          <span className="text-xs font-medium text-[#717971]">Operador:</span>
          <p className="text-xs font-bold text-[#053d1e]">{usuarioAtual?.nome || 'Operador'}</p>
        </div>
      </div>

      {feedbackSucesso && (
        <div
          role="status"
          className="bg-[#e6f4ea] text-[#053d1e] px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2 border border-[#b8f0c2] shadow-xs animate-in fade-in"
        >
          <CheckCircle2 className="w-5 h-5 text-[#053d1e] shrink-0" />
          <span>{feedbackSucesso}</span>
        </div>
      )}

      {feedbackErro && (
        <div
          role="alert"
          className="bg-[#ffdad6] text-[#93000a] px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2 border border-[#f1a9a3] shadow-xs animate-in fade-in"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{feedbackErro}</span>
        </div>
      )}

      {/* Grid Principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna Esquerda: Lista de Quartos Ocupados */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#c1c9bf] rounded-2xl p-4 shadow-xs">
            <div className="relative">
              <Search className="w-4 h-4 text-[#717971] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar por hóspede, número do quarto ou código..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#f8f9fa] border border-[#c1c9bf] rounded-xl focus:outline-none focus:border-[#053d1e]"
              />
            </div>
          </div>

          <div className="space-y-3">
            {reservasFiltradas.length === 0 ? (
              <div className="bg-white border border-[#c1c9bf] rounded-2xl p-8 text-center text-xs text-[#717971]">
                <LogOut className="w-8 h-8 mx-auto text-[#c1c9bf] mb-2 opacity-40" />
                <p className="font-semibold text-sm text-[#191c1d]">Nenhum quarto ocupado no momento.</p>
              </div>
            ) : (
              reservasFiltradas.map((res: any) => {
                const ehHoje = res.datasaida === dataHojeStr;
                const estaAtrasado = res.datasaida < dataHojeStr;
                const selecionado = reservaSelecionada?.reservaid === res.reservaid;

                return (
                  <div
                    key={res.reservaid}
                    onClick={() => {
                      setReservaSelecionada(res);
                      setObservacoesCheckout(res.observacoes_checkout || '');
                      setConsumosPendentes([]);
                      setConsumoEditandoId(null);
                      setConsumoParaExcluir(null);
                      setFeedbackErro(null);
                    }}
                    className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer ${selecionado
                        ? 'border-2 border-[#053d1e] bg-[#e6f4ea]/30 ring-2 ring-[#053d1e]/20 shadow-md'
                        : 'border-[#c1c9bf] hover:border-[#053d1e] hover:shadow-xs'
                      }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#e1e3e4]">
                      <div className="flex items-center gap-2">
                        <span className="font-['Manrope'] text-base font-bold text-[#191c1d]">{res.hospedenome}</span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#e6f4ea] text-[#053d1e] border border-[#b8f0c2]">
                          {res.codigo}
                        </span>
                      </div>
                      {ehHoje ? (
                        <span className="text-xs font-bold text-[#ba1a1a] bg-[#ffdad6] px-2.5 py-0.5 rounded-full border border-[#f1a9a3] w-fit">
                          Saída Prevista para Hoje
                        </span>
                      ) : estaAtrasado ? (
                        <span className="text-xs font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300 w-fit">
                          Saída Vencida ({formatarData(res.datasaida)})
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-[#414941] bg-[#f3f4f5] px-2.5 py-0.5 rounded-full w-fit">
                          Saída em {formatarData(res.datasaida)}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 text-xs text-[#414941]">
                      <div>
                        <span className="text-[#717971] text-[10px] block">Acomodação:</span>
                        <span className="font-bold text-[#053d1e]">
                          Quarto {res.quartocodigo || res.quartonumero}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#717971] text-[10px] block">Período:</span>
                        <span className="font-medium text-[#191c1d]">
                          {formatarData(res.dataentrada)} à {formatarData(res.datasaida)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#717971] text-[10px] block">Total Diárias:</span>
                        <span className="font-medium text-[#191c1d]">{formatarMoeda(res.valortotal)}</span>
                      </div>
                      <div>
                        <span className="text-[#717971] text-[10px] block">Saldo Pendente:</span>
                        <span className={`font-bold ${res.saldo > 0 ? 'text-[#ba1a1a]' : 'text-[#137333]'}`}>
                          {formatarMoeda(res.saldo)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Coluna Direita: Painel Interativo de Liquidação e Divisão */}
        <div className="lg:col-span-5">
          {reservaSelecionada ? (
            <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-md space-y-4 sticky top-20">
              <div className="flex items-center justify-between pb-3 border-b border-[#e1e3e4]">
                <h3 className="font-['Manrope'] text-base font-bold text-[#191c1d] flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-[#053d1e]" />
                  Fechamento de Conta
                </h3>
                <span className="text-xs font-extrabold text-[#053d1e] bg-[#e6f4ea] px-2.5 py-0.5 rounded-full border border-[#b8f0c2]">
                  Q{reservaSelecionada.quartocodigo || reservaSelecionada.quartonumero}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#f8f9fa] border border-[#e1e3e4] space-y-1 text-xs">
                <p className="font-bold text-sm text-[#191c1d]">{reservaSelecionada.hospedenome}</p>
                <p className="text-[#053d1e] font-semibold">
                  Acomodação {reservaSelecionada.quartonumero} {reservaSelecionada.quartocategoria}
                </p>
              </div>

              <button
                type="button"
                onClick={abrirModalConsumo}
                className="w-full py-2 border border-[#053d1e] text-[#053d1e] hover:bg-[#e6f4ea] rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                Adicionar Consumo Extra (Bar / Lojinha)
              </button>

              {(consumosDaReserva.length > 0 || consumosPendentes.length > 0) && (
                <div className="border border-[#c1c9bf] rounded-xl p-3 space-y-2 text-xs bg-white">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#717971] block">
                    Consumos da Conta:
                  </span>
                  {consumosDaReserva.map((consumo: any) => {
                    const estaEditando = consumoEditandoId === consumo.consumoid;
                    const estaAtualizando = atualizandoConsumoId === consumo.consumoid;
                    const subtotalEditado = Number((quantidadeEditando * Number(consumo.valorunitario || 0)).toFixed(2));

                    if (estaEditando) {
                      return (
                        <div
                          key={`salvo-${consumo.consumoid}`}
                          className="p-2.5 rounded-lg bg-[#e6f4ea]/60 border border-[#053d1e]/40 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#191c1d] truncate">
                              {consumo.produtonome || consumo.descricao}
                            </span>
                            <span className="text-[10px] text-[#414941] shrink-0">
                              {formatarMoeda(consumo.valorunitario)}/un
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={estaAtualizando || quantidadeEditando <= 1}
                                onClick={() => setQuantidadeEditando((q) => Math.max(1, q - 1))}
                                className="p-1 rounded-md border border-[#c1c9bf] bg-white hover:bg-[#f3f4f5] disabled:opacity-40 cursor-pointer"
                                title="Diminuir quantidade"
                              >
                                <Minus className="w-3.5 h-3.5 text-[#191c1d]" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                value={quantidadeEditando}
                                disabled={estaAtualizando}
                                onChange={(e) => setQuantidadeEditando(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    salvarEdicaoQuantidadeConsumo(consumo);
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    cancelarEdicaoConsumo();
                                  }
                                }}
                                aria-label="Nova quantidade"
                                className="w-14 px-1.5 py-1 text-center text-xs font-bold bg-white border border-[#c1c9bf] rounded-md focus:outline-none focus:border-[#053d1e]"
                              />
                              <button
                                type="button"
                                disabled={estaAtualizando}
                                onClick={() => setQuantidadeEditando((q) => q + 1)}
                                className="p-1 rounded-md border border-[#c1c9bf] bg-white hover:bg-[#f3f4f5] disabled:opacity-40 cursor-pointer"
                                title="Aumentar quantidade"
                              >
                                <Plus className="w-3.5 h-3.5 text-[#191c1d]" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-bold text-[#053d1e]">{formatarMoeda(subtotalEditado)}</span>
                              <button
                                type="button"
                                disabled={estaAtualizando}
                                onClick={() => salvarEdicaoQuantidadeConsumo(consumo)}
                                className="p-1 rounded-md bg-[#053d1e] text-white hover:bg-[#14532d] disabled:opacity-50 cursor-pointer"
                                title="Salvar quantidade"
                              >
                                {estaAtualizando ? (
                                  <LoaderCircle className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={estaAtualizando}
                                onClick={cancelarEdicaoConsumo}
                                className="p-1 rounded-md border border-[#c1c9bf] bg-white text-[#414941] hover:bg-[#f3f4f5] disabled:opacity-50 cursor-pointer"
                                title="Cancelar edição"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={`salvo-${consumo.consumoid}`}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#f8f9fa]"
                      >
                        <span className="truncate">
                          {consumo.quantidade}x {consumo.produtonome || consumo.descricao}
                        </span>
                        <span className="flex items-center gap-1.5 font-semibold shrink-0">
                          <span>{formatarMoeda(consumo.valortotal)}</span>
                          <button
                            type="button"
                            disabled={excluindoConsumo || atualizandoConsumoId !== null}
                            onClick={() => iniciarEdicaoConsumo(consumo)}
                            className="p-1 text-[#414941] hover:text-[#053d1e] hover:bg-[#e6f4ea] rounded-md transition-colors disabled:opacity-40 cursor-pointer"
                            title="Editar quantidade"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={excluindoConsumo || atualizandoConsumoId !== null}
                            onClick={() => setConsumoParaExcluir(consumo)}
                            className="p-1 text-[#ba1a1a] hover:text-[#93000a] hover:bg-[#ffdad6] rounded-md transition-colors disabled:opacity-40 cursor-pointer"
                            title="Excluir consumo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      </div>
                    );
                  })}
                  {consumosPendentes.map((consumo, indice) => {
                    const produto = produtosMap.get(consumo.produtoId);
                    const preco = Number(getVal(produto, 'preco', 'preco') || 0);
                    return (
                      <div
                        key={`pendente-${consumo.produtoId}-${indice}`}
                        className="flex justify-between gap-2 p-2 rounded-lg bg-[#fff8e1] border border-[#ffe088]"
                      >
                        <span className="truncate">
                          {consumo.quantidade}x {produto?.nome} <small className="text-amber-800 font-semibold">(novo)</small>
                        </span>
                        <span className="flex items-center gap-2 font-semibold shrink-0">
                          {formatarMoeda(preco * consumo.quantidade)}
                          <button
                            type="button"
                            onClick={() => removerConsumoPendente(indice)}
                            className="text-[#ba1a1a] hover:text-rose-900 cursor-pointer"
                            title="Remover"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </span>
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between font-bold text-[#191c1d] pt-2 border-t border-[#e1e3e4]">
                    <span>Total de Consumos:</span>
                    <span>{formatarMoeda(totalConsumosDaConta)}</span>
                  </div>
                </div>
              )}

              <div className="border border-[#c1c9bf] rounded-xl p-3.5 space-y-2 text-xs bg-[#f8f9fa]">
                <div className="flex justify-between text-[#414941]">
                  <span>Saldo da Hospedagem:</span>
                  <span className="font-semibold">{formatarMoeda(saldoHospedagem)}</span>
                </div>
                {totalConsumosDaConta > 0 && (
                  <div className="flex justify-between text-[#414941]">
                    <span>Consumos Extras (Bar e Lojinha):</span>
                    <span className="font-semibold">{formatarMoeda(totalConsumosDaConta)}</span>
                  </div>
                )}
                {totalTaxasParcelamento > 0 && (
                  <div className="flex justify-between text-amber-800 font-bold bg-amber-50 p-1.5 rounded-lg border border-amber-200">
                    <span className="flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5" /> Taxa de Máquina (Parcelamento 2x/3x):
                    </span>
                    <span>+{formatarMoeda(totalTaxasParcelamento)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold pt-2 border-t border-[#c1c9bf]">
                  <span className="text-[#191c1d]">Total a Pagar:</span>
                  <span className="text-[#053d1e]">{formatarMoeda(totalAcobrar)}</span>
                </div>
              </div>

              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3 space-y-1.5 text-xs">
                <label className="block text-[11px] font-bold text-[#053d1e] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#053d1e]" />
                  Data e Horário do Check-out:
                </label>
                <input
                  type="datetime-local"
                  value={checkoutRealizadoEm}
                  onChange={(e) => setCheckoutRealizadoEm(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-emerald-300 rounded-lg outline-none focus:border-[#053d1e] font-bold text-[#053d1e]"
                />
              </div>

              {/* SELETORES DE CENÁRIO PRONTO */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#191c1d] flex items-center gap-1.5">
                  <Split className="w-4 h-4 text-[#053d1e]" /> Como o cliente vai pagar?
                </span>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => cenarioJuntarTudo(reservaSelecionada, totalConsumosDaConta)}
                    className="p-2 rounded-xl border border-[#c1c9bf] bg-white text-[11px] font-bold text-[#191c1d] hover:bg-[#e6f4ea] hover:border-[#053d1e] transition-colors cursor-pointer flex flex-col items-center justify-center gap-1 text-center"
                    title="Junta hospedagem e bar/lojinha para pagar tudo de uma vez"
                  >
                    <DollarSign className="w-4 h-4 text-[#053d1e]" />
                    <span>Juntar Tudo</span>
                  </button>

                  <button
                    type="button"
                    onClick={cenarioSepararConta}
                    className="p-2 rounded-xl border border-[#c1c9bf] bg-white text-[11px] font-bold text-[#191c1d] hover:bg-[#e6f4ea] hover:border-[#053d1e] transition-colors cursor-pointer flex flex-col items-center justify-center gap-1 text-center"
                    title="Separa o saldo da hospedagem do valor do bar/lojinha"
                  >
                    <Layers className="w-4 h-4 text-[#053d1e]" />
                    <span>Pagar Separado</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setModalDividirAberta(true)}
                    className="p-2 rounded-xl border border-[#c1c9bf] bg-white text-[11px] font-bold text-[#191c1d] hover:bg-[#e6f4ea] hover:border-[#053d1e] transition-colors cursor-pointer flex flex-col items-center justify-center gap-1 text-center"
                    title="Divide a conta entre 2, 3 ou mais hóspedes"
                  >
                    <Users className="w-4 h-4 text-[#053d1e]" />
                    <span>Dividir Hóspedes</span>
                  </button>
                </div>
              </div>

              {/* LISTA DINÂMICA DE PAGAMENTOS */}
              <div className="space-y-3 border-t border-[#e1e3e4] pt-3">
                {totalAcobrar <= 0.01 && (
                  <div className="p-3 bg-[#e6f4ea] border border-[#b8f0c2] rounded-xl flex items-center gap-2.5 text-xs text-[#053d1e]">
                    <CheckCircle2 className="w-5 h-5 text-[#053d1e] shrink-0" />
                    <div>
                      <p className="font-bold">Reserva 100% quitada antecipadamente</p>
                      <p className="text-[11px] text-[#2d5a3c]">
                        Não há saldo em aberto ou consumos pendentes. O valor a cobrar é de R$ 0,00.
                      </p>
                    </div>
                  </div>
                )}

                {linhasPagamento.map((linha, index) => {
                  const valorBaseLinha = Number(linha.valor) || 0;
                  const eCredito = linha.formaPagamento === 'CARTAO_CREDITO';
                  const temTaxa = eCredito && (linha.parcelas === 2 || linha.parcelas === 3);

                  const valorComTaxa = valorBaseLinha + (temTaxa ? TAXA_CARTAO_PARCELADO : 0);
                  const valorParcela = linha.parcelas > 1 ? valorComTaxa / linha.parcelas : valorComTaxa;

                  return (
                    <div
                      key={linha.id}
                      className="p-3.5 border border-[#c1c9bf] rounded-xl bg-white space-y-2.5 shadow-xs relative"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={linha.descricao}
                          onChange={(e) => handleAtualizarLinha(linha.id, 'descricao', e.target.value)}
                          placeholder={`Descrição (ex: Hóspede ${index + 1})`}
                          className="font-bold text-xs text-[#191c1d] bg-transparent border-b border-transparent hover:border-[#c1c9bf] focus:border-[#053d1e] focus:outline-none flex-1"
                        />

                        {linhasPagamento.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoverLinha(linha.id)}
                            className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                            title="Remover pagamento"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-[#717971] mb-1">
                            Valor Base a Quitar (R$)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="R$ 0,00"
                            value={
                              Number(linha.valor) > 0
                                ? aplicarMascaraMoeda(String(Math.round(Number(linha.valor) * 100)))
                                : linha.valor === 0 && totalAcobrar <= 0.01
                                  ? 'R$ 0,00'
                                  : ''
                            }
                            onChange={(e) => {
                              const valorComMascara = aplicarMascaraMoeda(e.target.value);
                              const valorNumerico = desformatarMoeda(valorComMascara);
                              handleAtualizarLinha(linha.id, 'valor', valorNumerico);
                            }}
                            className="w-full px-3 py-1.5 border border-[#c1c9bf] rounded-lg text-xs font-bold text-[#053d1e] bg-[#f8f9fa] focus:outline-none focus:border-[#053d1e]"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-[#717971] mb-1">
                            Forma de Pagamento
                          </label>
                          <select
                            value={linha.formaPagamento}
                            onChange={(e) =>
                              handleAtualizarLinha(linha.id, 'formaPagamento', e.target.value as FormaPagamento)
                            }
                            className="w-full px-2.5 py-1.5 border border-[#c1c9bf] rounded-lg text-xs font-semibold bg-[#f8f9fa] focus:outline-none focus:border-[#053d1e]"
                          >
                            <option value="PIX">PIX</option>
                            <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                            <option value="CARTAO_DEBITO">Cartão de Débito</option>
                            <option value="DINHEIRO">Dinheiro em Espécie</option>
                            <option value="TRANSFERENCIA">Transferência / TED</option>
                          </select>
                        </div>
                      </div>

                      {eCredito && (
                        <div className="pt-1 text-xs bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-200 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-emerald-900 flex items-center gap-1 text-[11px]">
                              <CreditCard className="w-3.5 h-3.5 text-emerald-700" /> Parcelas do Cartão:
                            </span>
                            <select
                              value={linha.parcelas || 1}
                              onChange={(e) => handleAtualizarLinha(linha.id, 'parcelas', Number(e.target.value))}
                              className="px-2 py-1 border border-emerald-300 rounded text-xs font-bold text-[#053d1e] bg-white cursor-pointer"
                            >
                              <option value={1}>1x (à vista - sem taxa)</option>
                              <option value={2}>2x (+ R$ 65,00 taxa de máquina)</option>
                              <option value={3}>3x (+ R$ 65,00 taxa de máquina)</option>
                            </select>
                          </div>

                          <div className="flex justify-between items-center text-[11px] pt-1 border-t border-emerald-200/60 font-semibold text-emerald-950">
                            <span>
                              {temTaxa ? (
                                <span className="text-amber-900 font-bold">
                                  Passar na Máquina ({linha.parcelas}x):
                                </span>
                              ) : (
                                <span>Passar na Máquina (1x):</span>
                              )}
                            </span>
                            <span className="font-extrabold text-[#053d1e]">
                              {linha.parcelas > 1
                                ? `${linha.parcelas}x de ${formatarMoeda(valorParcela)} (${formatarMoeda(valorComTaxa)})`
                                : formatarMoeda(valorComTaxa)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={handleAdicionarLinha}
                  className="w-full py-2 border border-dashed border-[#053d1e] text-[#053d1e] hover:bg-[#e6f4ea] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  + Adicionar Outro Pagamento Manual
                </button>
              </div>

              {/* DEMONSTRATIVO EM TEMPO REAL */}
              <div className="p-3.5 rounded-xl border bg-[#f8f9fa] space-y-2 text-xs">
                <div className="flex justify-between items-center text-[#414941]">
                  <span>Total da Conta (com taxas):</span>
                  <span className="font-bold text-[#191c1d]">{formatarMoeda(totalAcobrar)}</span>
                </div>
                <div className="flex justify-between items-center text-[#414941]">
                  <span>Total Informado nos Pagamentos:</span>
                  <span className="font-bold text-[#053d1e]">{formatarMoeda(totalInformado)}</span>
                </div>

                <div className="pt-2 border-t border-[#c1c9bf] flex justify-between items-center text-sm font-extrabold">
                  {saldoRestante > 0.01 ? (
                    <>
                      <span className="text-amber-800">Saldo Restante a Pagar:</span>
                      <span className="text-amber-800">{formatarMoeda(saldoRestante)}</span>
                    </>
                  ) : saldoRestante < -0.01 ? (
                    <>
                      <span className="text-rose-700">Troco / Valor a Maior:</span>
                      <span className="text-rose-700">{formatarMoeda(Math.abs(saldoRestante))}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-emerald-800">Conta Equilibrada!</span>
                      <span className="text-emerald-800">R$ 0,00</span>
                    </>
                  )}
                </div>
              </div>

              {/* Observações do Check-out */}
              <div className="space-y-1.5">
                <label htmlFor="observacoes-checkout" className="block text-xs font-bold text-[#191c1d]">
                  Observações do Check-out (Acertos / Divisões Financeiras)
                </label>
                <textarea
                  id="observacoes-checkout"
                  rows={3}
                  value={observacoesCheckout}
                  onChange={(e) => setObservacoesCheckout(e.target.value)}
                  placeholder="Ex: Ediane quitou R$ 1.300 + R$ 65 taxa no crédito 3x; Maisa pagou R$ 1.375 + R$ 65 taxa..."
                  className="w-full p-2.5 text-xs bg-[#f8f9fa] border border-[#c1c9bf] rounded-xl focus:border-[#053d1e] focus:outline-none resize-none transition-colors"
                />
              </div>

              {/* AÇÃO FINAL */}
              <div className="space-y-2 pt-2">
                {Math.abs(saldoRestante) <= 0.01 ? (
                  <button
                    type="button"
                    onClick={() => handleProcessarCheckout(true)}
                    disabled={processandoCheckout}
                    className="w-full py-3.5 bg-[#166534] hover:bg-[#14532d] text-white rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-98"
                  >
                    {processandoCheckout ? (
                      <LoaderCircle className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5" />
                    )}
                    <span>
                      {totalAcobrar <= 0.01 ? 'Concluir Check-out (Conta Zerada)' : 'Liquidar Conta & Liberar Quarto'}
                    </span>
                  </button>
                ) : totalInformado > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleProcessarCheckout(false)}
                    disabled={processandoCheckout || saldoRestante < -0.01}
                    className="w-full py-3.5 bg-[#d97706] hover:bg-[#b45309] text-white rounded-xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-98"
                  >
                    {processandoCheckout ? (
                      <LoaderCircle className="w-4 h-4 animate-spin" />
                    ) : (
                      <Clock className="w-5 h-5" />
                    )}
                    <span>Registrar Pagamento Parcial ({formatarMoeda(totalInformado)})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full py-3.5 bg-slate-200 text-slate-500 rounded-xl font-bold text-xs cursor-not-allowed"
                  >
                    Informe os Valores para Continuar
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#f8f9fa] border border-dashed border-[#c1c9bf] rounded-2xl p-8 text-center text-xs text-[#717971]">
              <Receipt className="w-10 h-10 mx-auto text-[#c1c9bf] mb-2 opacity-40" />
              <p className="font-semibold text-sm text-[#191c1d]">Selecione um quarto ocupado</p>
              <p className="mt-1">Clique no card do hóspede na lista ao lado para iniciar o acerto de contas.</p>
            </div>
          )}
        </div>
      </div>

      {/* MODAL INTELIGENTE DE DIVISÃO ENTRE HÓSPEDES */}
      {modalDividirAberta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-[#c1c9bf] shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#e1e3e4] pb-3">
              <h3 className="font-['Manrope'] text-base font-bold text-[#191c1d] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#053d1e]" />
                Dividir Conta em Hóspedes
              </h3>
              <button
                type="button"
                onClick={() => setModalDividirAberta(false)}
                className="p-1 text-[#414941] hover:bg-[#f3f4f5] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#414941]">O que deseja dividir?</label>
              <div className="grid grid-cols-3 gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTipoAlvoDivisao('TUDO')}
                  className={`p-2 rounded-lg font-bold border transition-colors ${tipoAlvoDivisao === 'TUDO'
                      ? 'bg-[#053d1e] text-white border-[#053d1e]'
                      : 'border-[#c1c9bf] bg-[#f8f9fa] text-[#191c1d]'
                    }`}
                >
                  Tudo Junto
                </button>
                <button
                  type="button"
                  onClick={() => setTipoAlvoDivisao('HOSPEDAGEM')}
                  className={`p-2 rounded-lg font-bold border transition-colors ${tipoAlvoDivisao === 'HOSPEDAGEM'
                      ? 'bg-[#053d1e] text-white border-[#053d1e]'
                      : 'border-[#c1c9bf] bg-[#f8f9fa] text-[#191c1d]'
                    }`}
                >
                  Só Diárias
                </button>
                <button
                  type="button"
                  onClick={() => setTipoAlvoDivisao('CONSUMOS')}
                  className={`p-2 rounded-lg font-bold border transition-colors ${tipoAlvoDivisao === 'CONSUMOS'
                      ? 'bg-[#053d1e] text-white border-[#053d1e]'
                      : 'border-[#c1c9bf] bg-[#f8f9fa] text-[#191c1d]'
                    }`}
                >
                  Só Bar/Loja
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#414941]">Quantidade de pessoas:</label>
              <div className="grid grid-cols-5 gap-2">
                {[2, 3, 4, 5, 6].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setQtdPessoasDivisao(num)}
                    className={`py-2.5 rounded-xl font-extrabold text-xs border transition-colors ${qtdPessoasDivisao === num
                        ? 'bg-[#053d1e] text-white border-[#053d1e]'
                        : 'border-[#c1c9bf] bg-[#f8f9fa] text-[#191c1d] hover:bg-[#e6f4ea]'
                      }`}
                  >
                    {num}x
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 bg-[#f8f9fa] rounded-xl border border-[#e1e3e4] text-xs space-y-1">
              <div className="flex justify-between">
                <span>Valor por pessoa (sem taxas):</span>
                <strong className="text-[#053d1e]">
                  {formatarMoeda(
                    (tipoAlvoDivisao === 'TUDO'
                      ? saldoHospedagem + totalConsumosDaConta
                      : tipoAlvoDivisao === 'HOSPEDAGEM'
                        ? saldoHospedagem
                        : totalConsumosDaConta) / qtdPessoasDivisao
                  )}
                </strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#e1e3e4] pt-3">
              <button
                type="button"
                onClick={() => setModalDividirAberta(false)}
                className="px-4 py-2 border border-[#c1c9bf] text-[#414941] hover:bg-[#f3f4f5] rounded-xl text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleAplicarDivisao}
                className="px-4 py-2 bg-[#053d1e] text-white hover:bg-[#043017] rounded-xl text-xs font-bold cursor-pointer"
              >
                Aplicar Divisão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Consumo Extra com SelectBuscaProduto */}
      {modalConsumoAberta && reservaSelecionada && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              adicionarConsumoPendente();
            }}
            className="bg-white rounded-2xl border border-[#c1c9bf] shadow-2xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#e1e3e4] pb-3">
              <div>
                <h3 className="font-['Manrope'] text-base font-bold text-[#191c1d] flex items-center gap-2">
                  <Coffee className="w-5 h-5 text-[#053d1e]" />
                  Adicionar Consumo Extra
                </h3>
                <p className="text-xs text-[#717971] mt-1">
                  {reservaSelecionada.hospedenome} • Quarto {reservaSelecionada.quartonumero}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalConsumoAberta(false)}
                disabled={salvandoConsumo}
                className="p-1 text-[#414941] hover:bg-[#f3f4f5] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-[#414941]">Produto</label>
              <SelectBuscaProduto
                produtos={produtos}
                valorSelecionadoId={produtoSelecionadoId}
                onSelecionar={(id) => setProdutoSelecionadoId(id)}
                placeholder="Selecione ou busque o produto..."
              />
            </div>

            <div className="space-y-1.5 text-xs">
              <label htmlFor="quantidade-consumo" className="block font-semibold text-[#414941]">
                Quantidade
              </label>
              <input
                id="quantidade-consumo"
                required
                min={1}
                max={Number(getVal(produtoSelecionado, 'estoque', 'estoque') || 999)}
                type="number"
                value={quantidadeConsumo}
                onChange={(event) => setQuantidadeConsumo(Math.max(1, Number(event.target.value)))}
                className="w-full p-2.5 border border-[#c1c9bf] rounded-xl bg-[#f8f9fa] font-bold text-xs focus:outline-none focus:border-[#053d1e]"
              />
            </div>

            {produtoSelecionado && (
              <div className="p-3 rounded-xl bg-[#f8f9fa] border border-[#e1e3e4] text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Valor unitário:</span>
                  <strong>{formatarMoeda(Number(getVal(produtoSelecionado, 'preco', 'preco') || 0))}</strong>
                </div>
                <div className="flex justify-between text-[#053d1e]">
                  <span>Total do consumo:</span>
                  <strong>
                    {formatarMoeda(Number(getVal(produtoSelecionado, 'preco', 'preco') || 0) * quantidadeConsumo)}
                  </strong>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setModalConsumoAberta(false)}
                disabled={salvandoConsumo}
                className="py-2.5 border border-[#c1c9bf] text-[#414941] hover:bg-[#f3f4f5] disabled:opacity-60 rounded-xl text-xs font-bold cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={adicionarConsumoPendente}
                disabled={salvandoConsumo || !produtoSelecionado}
                className="py-2.5 border border-[#053d1e] text-[#053d1e] hover:bg-[#e6f4ea] disabled:opacity-60 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar
              </button>
            </div>

            <div className="border-t border-[#e1e3e4] pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#191c1d]">
                <span>Produtos nesta conta ({consumosPendentes.length})</span>
                <span>{formatarMoeda(totalConsumosPendentes)}</span>
              </div>
              {consumosPendentes.length === 0 ? (
                <p className="text-xs text-[#717971]">Selecione um produto para adicionar à conta.</p>
              ) : (
                consumosPendentes.map((consumo, indice) => {
                  const produto = produtosMap.get(consumo.produtoId);
                  const preco = Number(getVal(produto, 'preco', 'preco') || 0);
                  return (
                    <div
                      key={`${consumo.produtoId}-${indice}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#f8f9fa] text-xs"
                    >
                      <span>
                        {consumo.quantidade}x {produto?.nome}
                      </span>
                      <span className="flex items-center gap-2 font-semibold">
                        {formatarMoeda(preco * consumo.quantidade)}
                        <button
                          type="button"
                          onClick={() => removerConsumoPendente(indice)}
                          className="text-[#ba1a1a] cursor-pointer"
                          title="Remover produto"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </form>
        </div>
      )}

      {salvandoConsumo && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-xs"
          role="status"
          aria-live="polite"
        >
          <div className="bg-white rounded-xl px-5 py-4 shadow-xl flex items-center gap-3 text-sm font-semibold text-[#053d1e]">
            <LoaderCircle className="w-5 h-5 animate-spin" /> Salvando consumo...
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Exclusão de Consumo */}
      <ModalConfirmacao
        aberto={Boolean(consumoParaExcluir)}
        titulo="Excluir Consumo da Conta"
        mensagem={
          consumoParaExcluir
            ? `Tem certeza que deseja excluir "${consumoParaExcluir.quantidade}x ${consumoParaExcluir.produtonome || consumoParaExcluir.descricao}" (${formatarMoeda(consumoParaExcluir.valortotal)}) da conta de ${reservaSelecionada?.hospedenome || 'o hóspede'}? O Total de Consumos e o Saldo Pendente serão recalculados imediatamente.`
            : ''
        }
        tipo="perigo"
        textoConfirmar={excluindoConsumo ? 'Excluindo...' : 'Sim, Excluir'}
        textoCancelar="Cancelar"
        onConfirmar={confirmarExclusaoConsumo}
        onCancelar={() => {
          if (!excluindoConsumo) setConsumoParaExcluir(null);
        }}
      />

      {/* Modal de Confirmação de Check-out com Conta Zerada */}
      <ModalConfirmacao
        aberto={modalContaZeradaAberta}
        titulo="Check-out com Valor Zerado"
        mensagem={`O valor total a cobrar desta conta é R$ 0,00, pois as diárias já foram 100% quitadas na reserva e não constam consumos em aberto para ${reservaSelecionada?.hospedenome || 'o hóspede'
          }. Deseja continuar e concluir o check-out?`}
        tipo="info"
        textoConfirmar="Sim, Concluir Check-out"
        textoCancelar="Voltar"
        onConfirmar={() => handleProcessarCheckout(true, true)}
        onCancelar={() => setModalContaZeradaAberta(false)}
      />

      {/* Modal de Comprovante de Check-out */}
      {comprovanteCheckout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl border border-[#c1c9bf] shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="text-center pb-3 border-b border-[#e1e3e4]">
              <div className="w-12 h-12 rounded-full bg-[#e6f4ea] text-[#053d1e] flex items-center justify-center mx-auto mb-2 border border-[#b8f0c2]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="font-['Manrope'] text-lg font-bold text-[#191c1d]">
                {comprovanteCheckout.pagamentoParcial ? 'Pagamento Parcial Registrado!' : 'Check-out Finalizado!'}
              </h3>
              <p className="text-xs text-[#414941]">Hotel Fazenda Anew • Corguinho/MS</p>
            </div>

            <div className="space-y-2 text-xs p-4 bg-[#f8f9fa] rounded-xl border border-[#e1e3e4]">
              <div className="flex justify-between">
                <span className="text-[#717971]">Hóspede:</span>
                <span className="font-bold text-[#191c1d]">{comprovanteCheckout.reserva.hospedenome}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#717971]">Acomodação:</span>
                <span className="font-bold text-[#053d1e]">
                  Quarto {comprovanteCheckout.reserva.quartocodigo || comprovanteCheckout.reserva.quartonumero}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#717971]">Realizado em:</span>
                <span className="font-semibold text-[#053d1e]">
                  {comprovanteCheckout.reserva.checkoutrealizadoem
                    ? new Date(comprovanteCheckout.reserva.checkoutrealizadoem).toLocaleString('pt-BR')
                    : new Date().toLocaleString('pt-BR')}
                </span>
              </div>
              {comprovanteCheckout.taxasAdicionais > 0 && (
                <div className="flex justify-between text-amber-800">
                  <span>Taxas de Cartão Parcelado:</span>
                  <span className="font-bold">+{formatarMoeda(comprovanteCheckout.taxasAdicionais)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 border-t border-[#e1e3e4]">
                <span className="text-[#717971]">Total Efetivamente Pago:</span>
                <span className="font-bold text-[#137333]">{formatarMoeda(comprovanteCheckout.totalPago)}</span>
              </div>
              {(comprovanteCheckout.observacoesCheckout || comprovanteCheckout.reserva.observacoes_checkout) && (
                <div className="pt-2 border-t border-[#e1e3e4] text-left">
                  <span className="text-[#717971] block font-semibold mb-1 text-[11px]">
                    Observações do Check-out:
                  </span>
                  <p className="text-[#191c1d] bg-white p-2.5 rounded-lg border border-[#c1c9bf] whitespace-pre-wrap leading-relaxed text-xs">
                    {comprovanteCheckout.observacoesCheckout || comprovanteCheckout.reserva.observacoes_checkout}
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl border border-[#c1c9bf] hover:bg-[#f3f4f5] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Imprimir Recibo
              </button>
              <button
                type="button"
                onClick={() => setComprovanteCheckout(null)}
                className="flex-1 py-2.5 bg-[#053d1e] text-white rounded-xl text-xs font-bold hover:bg-[#225533] cursor-pointer"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};