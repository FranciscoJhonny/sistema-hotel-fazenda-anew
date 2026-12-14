import { Reserva, StatusReserva } from '../../tipos';
import { apiCliente } from './apiCliente';
import { ResultadoSupabase } from './types';

export interface ResultadoPaginadoReservas {
  itens: Reserva[];
  totalRegistros: number;
  paginaAtual: number;
  tamanhoPagina: number;
  totalPaginas: number;
}

export interface FiltrosPaginadosReservas {
  pagina: number;
  tamanhoPagina?: number;
  busca?: string;
  dataInicio?: string;
  dataFim?: string;
  status?: string;
  quartoId?: string | number;
}

export interface IReservaService {
  listar(filtros?: any): Promise<ResultadoSupabase<Reserva[]>>;
  listarPaginado(filtros: FiltrosPaginadosReservas): Promise<ResultadoSupabase<ResultadoPaginadoReservas>>;
  obterPorId(id: number | string): Promise<ResultadoSupabase<Reserva>>;
  obterPorCodigo(codigo: string): Promise<ResultadoSupabase<Reserva>>;
  listarPorQuarto(quartoId: number | string): Promise<ResultadoSupabase<Reserva[]>>;
  listarPorHospede(hospedeId: number | string): Promise<ResultadoSupabase<Reserva[]>>;
  listarPorPeriodo(dataInicio: string, dataFim: string): Promise<ResultadoSupabase<Reserva[]>>;
  listarAcompanhantesPorReserva(reservaId: number | string): Promise<ResultadoSupabase<any[]>>;
  listarAcompanhantesPorPeriodo(dataInicio: string, dataFim: string): Promise<ResultadoSupabase<any[]>>;
  sincronizarAcompanhantes(
    reservaId: number | string,
    payload: { novos: any[]; removidosIds: number[] }
  ): Promise<ResultadoSupabase<boolean>>;
  atualizarStatus(id: number | string, status: StatusReserva): Promise<ResultadoSupabase<Reserva>>;
  realizarCheckin(id: number | string, usuarioNomeOuId: string): Promise<ResultadoSupabase<Reserva>>;
  realizarCheckout(id: number | string, usuarioNomeOuId: string): Promise<ResultadoSupabase<Reserva>>;
  criar(reserva: Partial<Reserva>): Promise<ResultadoSupabase<Reserva>>;
  atualizar(id: number | string, reserva: Partial<Reserva>): Promise<ResultadoSupabase<Reserva>>;
  desativar(id: number | string): Promise<ResultadoSupabase<Reserva>>;
  excluir(id: number | string): Promise<ResultadoSupabase<boolean>>;
}

function enriquecerReserva(r: any): Reserva {
  if (!r) return r;

  const categoria = r.quartoCategoria || r.quartocategoria || r.quarto?.categoria || '';
  const numero = r.quartoNumero || r.quartonumero || r.quarto?.numero || '';
  const codigoQuarto = r.quartoCodigo || r.quartocodigo || r.quarto?.codigoidentificador || '';
  const nomeHospede = r.hospedeNome || r.hospedenome || r.hospede?.nomecompleto || '';
  const telHospede = r.hospedeTelefone || r.hospedetelefone || r.hospede?.telefone || '';
  const emailHospede = r.hospedeEmail || r.hospedeemail || r.hospede?.email || '';
  const cpfHospede = r.hospedeCpf || r.hospedecpf || r.hospede?.cpf || '';
  const totalConsumos = Number(r.totalConsumos ?? r.totalconsumos ?? 0);

  const checkinEm = r.checkinRealizadoEm || r.checkinrealizadoem || undefined;
  const checkoutEm = r.checkoutRealizadoEm || r.checkoutrealizadoem || undefined;
  const checkinUser = r.checkinUsuario || r.checkinusuario || r.checkinUsuarioId || undefined;
  const checkoutUser = r.checkoutUsuario || r.checkoutusuario || r.checkoutUsuarioId || undefined;

  return {
    ...r,
    reservaid: Number(r.reservaid || r.reservaId),
    reservaId: Number(r.reservaid || r.reservaId),
    quartoid: Number(r.quartoid || r.quartoId),
    quartoId: Number(r.quartoid || r.quartoId),
    hospedeid: Number(r.hospedeid || r.hospedeId),
    hospedeId: Number(r.hospedeid || r.hospedeId),
    statusreserva: r.statusreserva || r.statusReserva || 'PENDENTE',
    statusReserva: r.statusreserva || r.statusReserva || 'PENDENTE',
    valortotal: Number(r.valortotal !== undefined ? r.valortotal : (r.valorTotal || 0)),
    valorTotal: Number(r.valortotal !== undefined ? r.valortotal : (r.valorTotal || 0)),
    valorpago: Number(r.valorpago !== undefined ? r.valorpago : (r.valorPago || 0)),
    valorPago: Number(r.valorpago !== undefined ? r.valorpago : (r.valorPago || 0)),
    saldo: Number(r.saldo !== undefined ? r.saldo : 0),
    totalConsumos,
    totalconsumos: totalConsumos,
    quartocategoria: categoria,
    quartoCategoria: categoria,
    quartonumero: numero,
    quartoNumero: numero,
    quartocodigo: codigoQuarto,
    quartoCodigo: codigoQuarto,
    hospedenome: nomeHospede,
    hospedeNome: nomeHospede,
    hospedetelefone: telHospede,
    hospedeTelefone: telHospede,
    hospedeemail: emailHospede,
    hospedeEmail: emailHospede,
    hospedecpf: cpfHospede,
    hospedeCpf: cpfHospede,
    checkinrealizadoem: checkinEm,
    checkinRealizadoEm: checkinEm,
    checkinusuario: checkinUser,
    checkinUsuario: checkinUser,
    checkoutrealizadoem: checkoutEm,
    checkoutRealizadoEm: checkoutEm,
    checkoutusuario: checkoutUser,
    checkoutUsuario: checkoutUser,
    quarto: {
      categoria,
      numero,
      codigoidentificador: codigoQuarto,
    },
    hospede: {
      nomecompleto: nomeHospede,
      telefone: telHospede,
      email: emailHospede,
      cpf: cpfHospede,
    },
  } as unknown as Reserva;
}

export class ReservaService implements IReservaService {
  public async listar(filtros?: any): Promise<ResultadoSupabase<Reserva[]>> {
    const paramsApi: Record<string, any> = {};
    if (filtros?.dataInicio) paramsApi.dataInicio = filtros.dataInicio;
    if (filtros?.dataFim) paramsApi.dataFim = filtros.dataFim;

    const resApi = await apiCliente.get<any[]>('/api/reserva/get-lista-reserva', paramsApi);
    if (resApi.sucesso && Array.isArray(resApi.dados)) {
      return {
        ...resApi,
        dados: resApi.dados.map(enriquecerReserva),
      };
    }
    return {
      sucesso: resApi.sucesso,
      dados: [],
      erro: resApi.erro,
      statusHttp: resApi.statusHttp,
    };
  }

  public async listarPaginado(
    filtros: FiltrosPaginadosReservas
  ): Promise<ResultadoSupabase<ResultadoPaginadoReservas>> {
    const params: Record<string, any> = {
      pagina: filtros.pagina || 1,
      tamanhoPagina: filtros.tamanhoPagina || 15,
    };

    if (filtros.busca?.trim()) params.busca = filtros.busca.trim();
    if (filtros.dataInicio) params.dataInicio = filtros.dataInicio;
    if (filtros.dataFim) params.dataFim = filtros.dataFim;
    if (filtros.status && filtros.status !== 'TODOS') params.status = filtros.status;
    if (filtros.quartoId && filtros.quartoId !== 'TODOS') params.quartoId = Number(filtros.quartoId);

    const resApi = await apiCliente.get<any>('/api/reserva/paginado', params);
    if (resApi.sucesso && resApi.dados) {
      const dados = resApi.dados;
      const listaBruta = dados.itens || dados.Itens || [];
      return {
        sucesso: true,
        statusHttp: resApi.statusHttp,
        dados: {
          itens: listaBruta.map(enriquecerReserva),
          totalRegistros: Number(dados.totalRegistros ?? dados.TotalRegistros ?? 0),
          paginaAtual: Number(dados.paginaAtual ?? dados.PaginaAtual ?? 1),
          tamanhoPagina: Number(dados.tamanhoPagina ?? dados.TamanhoPagina ?? 15),
          totalPaginas: Math.max(1, Number(dados.totalPaginas ?? dados.TotalPaginas ?? 1)),
        },
      };
    }

    return {
      sucesso: false,
      erro: resApi.erro,
      statusHttp: resApi.statusHttp,
      dados: {
        itens: [],
        totalRegistros: 0,
        paginaAtual: 1,
        tamanhoPagina: filtros.tamanhoPagina || 15,
        totalPaginas: 1,
      },
    };
  }

  public async obterPorId(id: number | string): Promise<ResultadoSupabase<Reserva>> {
    const resApi = await apiCliente.get<any>(`/api/reserva/get-reserva/${id}`);
    if (resApi.sucesso && resApi.dados) {
      return {
        ...resApi,
        dados: enriquecerReserva(resApi.dados),
      };
    }
    return resApi;
  }

  public async obterPorCodigo(codigo: string): Promise<ResultadoSupabase<Reserva>> {
    const resApi = await apiCliente.get<any>(`/api/reserva/get-reserva-por-codigo/${encodeURIComponent(codigo)}`);
    if (resApi.sucesso && resApi.dados) {
      return {
        ...resApi,
        dados: enriquecerReserva(resApi.dados),
      };
    }
    return resApi;
  }

  public async listarPorQuarto(quartoId: number | string): Promise<ResultadoSupabase<Reserva[]>> {
    const resApi = await apiCliente.get<any[]>(`/api/reserva/listar-por-quarto/${quartoId}`);
    if (resApi.sucesso && Array.isArray(resApi.dados)) {
      return {
        ...resApi,
        dados: resApi.dados.map(enriquecerReserva),
      };
    }
    return {
      sucesso: resApi.sucesso,
      dados: [],
      erro: resApi.erro,
      statusHttp: resApi.statusHttp,
    };
  }

  public async listarPorHospede(hospedeId: number | string): Promise<ResultadoSupabase<Reserva[]>> {
    const resApi = await apiCliente.get<any[]>(`/api/reserva/listar-por-hospede/${hospedeId}`);
    if (resApi.sucesso && Array.isArray(resApi.dados)) {
      return {
        ...resApi,
        dados: resApi.dados.map(enriquecerReserva),
      };
    }
    return {
      sucesso: resApi.sucesso,
      dados: [],
      erro: resApi.erro,
      statusHttp: resApi.statusHttp,
    };
  }

  public async listarPorPeriodo(dataInicio: string, dataFim: string): Promise<ResultadoSupabase<Reserva[]>> {
    return this.listar({ dataInicio, dataFim, apenasAtivos: true });
  }

  public async listarAcompanhantesPorReserva(reservaId: number | string): Promise<ResultadoSupabase<any[]>> {
    return await apiCliente.get<any[]>(`/api/reserva/${reservaId}/acompanhantes`);
  }

  public async listarAcompanhantesPorPeriodo(dataInicio: string, dataFim: string): Promise<ResultadoSupabase<any[]>> {
    return await apiCliente.get<any[]>('/api/reserva/acompanhantes-por-periodo', { dataInicio, dataFim });
  }

  public async sincronizarAcompanhantes(
    reservaId: number | string,
    payload: { novos: any[]; removidosIds: number[] }
  ): Promise<ResultadoSupabase<boolean>> {
    return await apiCliente.post<boolean>(`/api/reserva/${reservaId}/sincronizar-acompanhantes`, payload);
  }

  public async verificarConflito(
    quartoId: number,
    dataEntrada: string,
    dataSaida: string,
    reservaIdIgnorar?: number,
    tipoAtendimento?: string
  ): Promise<ResultadoSupabase<{ temConflito: boolean; motivo?: string; reservaConflitante?: any }>> {
    const payload = {
      quartoId: Number(quartoId),
      dataEntrada,
      dataSaida,
      reservaIdIgnorar: reservaIdIgnorar ? Number(reservaIdIgnorar) : null,
      tipoAtendimento: tipoAtendimento || 'HOSPEDAGEM',
    };
    return await apiCliente.post<any>('/api/reserva/verificar-conflito', payload);
  }

  public async calcularDisponibilidadeQuartos(
    dataEntrada: string,
    dataSaida: string,
    reservaIdIgnorar?: number
  ): Promise<ResultadoSupabase<any[]>> {
    const params: Record<string, any> = { dataEntrada, dataSaida };
    if (reservaIdIgnorar) params.reservaIdIgnorar = reservaIdIgnorar;
    return await apiCliente.get<any[]>('/api/reserva/calcular-disponibilidade-quartos', params);
  }

  public async criar(reserva: Partial<Reserva>): Promise<ResultadoSupabase<Reserva>> {
    const {
      quartocategoria,
      quartonumero,
      quartocodigo,
      hospedenome,
      hospedetelefone,
      hospedeemail,
      quarto,
      hospede,
      ...dadosLimpos
    } = reserva as any;

    const dataReserva = dadosLimpos.datareserva || dadosLimpos.dataReserva || new Date().toISOString();

    const payloadApi = {
      codigo: dadosLimpos.codigo || null,
      quartoId: Number(dadosLimpos.quartoid || dadosLimpos.quartoId),
      hospedeId: Number(dadosLimpos.hospedeid || dadosLimpos.hospedeId),
      cadastroId: dadosLimpos.cadastroid || dadosLimpos.cadastroId ? Number(dadosLimpos.cadastroid || dadosLimpos.cadastroId) : null,
      pacoteId: dadosLimpos.pacoteid || dadosLimpos.pacoteId ? Number(dadosLimpos.pacoteid || dadosLimpos.pacoteId) : null,
      dataEntrada: dadosLimpos.dataentrada || dadosLimpos.dataEntrada,
      dataSaida: dadosLimpos.datasaida || dadosLimpos.dataSaida,
      dataReserva: dataReserva,
      tipoAtendimento: dadosLimpos.tipoatendimento || dadosLimpos.tipoAtendimento || 'HOSPEDAGEM',
      statusReserva: dadosLimpos.statusreserva || dadosLimpos.statusReserva || 'PENDENTE',
      adultos: Number(dadosLimpos.adultos || 1),
      criancas: Number(dadosLimpos.criancas || 0),
      valorDiaria: Number(dadosLimpos.valordiaria || dadosLimpos.valorDiaria || 0),
      valorTotal: Number(dadosLimpos.valortotal || dadosLimpos.valorTotal || 0),
      valorPago: Number(dadosLimpos.valorpago || dadosLimpos.valorPago || 0),
      saldo: Number(dadosLimpos.saldo !== undefined ? dadosLimpos.saldo : (dadosLimpos.valortotal || dadosLimpos.valorTotal || 0) - (dadosLimpos.valorpago || dadosLimpos.valorPago || 0)),
      formaPagamento: dadosLimpos.formapagamento || dadosLimpos.formaPagamento || 'PIX',
      statusPagamento: dadosLimpos.statuspagamento || dadosLimpos.statusPagamento || 'PENDENTE',
      observacoes: dadosLimpos.observacoes || null,
      horarioPrevistoChegada: dadosLimpos.horarioprevistochegada || dadosLimpos.horarioPrevistoChegada || null,
      horarioPrevistoSaida: dadosLimpos.horarioprevistosaida || dadosLimpos.horarioPrevistoSaida || null,
    };

    const resApi = await apiCliente.post<any>('/api/reserva/post-reserva', payloadApi);
    if (resApi.sucesso && resApi.dados) {
      return {
        ...resApi,
        dados: enriquecerReserva(resApi.dados),
      };
    }
    return resApi;
  }

  public async atualizar(id: number | string, reserva: Partial<Reserva>): Promise<ResultadoSupabase<Reserva>> {
    const {
      quartocategoria,
      quartonumero,
      quartocodigo,
      hospedenome,
      hospedetelefone,
      hospedeemail,
      quarto,
      hospede,
      ...dadosBanco
    } = reserva as any;

    const payloadApi: Record<string, any> = {
      reservaId: Number(id),
      ...dadosBanco,
    };
    if (dadosBanco.quartoid !== undefined) payloadApi.quartoId = Number(dadosBanco.quartoid);
    if (dadosBanco.hospedeid !== undefined) payloadApi.hospedeId = Number(dadosBanco.hospedeid);
    if (dadosBanco.cadastroid !== undefined) payloadApi.cadastroId = dadosBanco.cadastroid ? Number(dadosBanco.cadastroid) : null;
    if (dadosBanco.pacoteid !== undefined) payloadApi.pacoteId = dadosBanco.pacoteid ? Number(dadosBanco.pacoteid) : null;
    if (dadosBanco.dataentrada !== undefined) payloadApi.dataEntrada = dadosBanco.dataentrada;
    if (dadosBanco.datasaida !== undefined) payloadApi.dataSaida = dadosBanco.datasaida;
    if (dadosBanco.statusreserva !== undefined) payloadApi.statusReserva = dadosBanco.statusreserva;
    if (dadosBanco.tipoatendimento !== undefined) payloadApi.tipoAtendimento = dadosBanco.tipoatendimento;
    if (dadosBanco.valortotal !== undefined) payloadApi.valorTotal = Number(dadosBanco.valortotal);
    if (dadosBanco.valorpago !== undefined) payloadApi.valorPago = Number(dadosBanco.valorpago);
    if (dadosBanco.formapagamento !== undefined) payloadApi.formaPagamento = dadosBanco.formapagamento;
    if (dadosBanco.statuspagamento !== undefined) payloadApi.statusPagamento = dadosBanco.statuspagamento;
    if (dadosBanco.horarioprevistochegada !== undefined) payloadApi.horarioPrevistoChegada = dadosBanco.horarioprevistochegada;
    if (dadosBanco.horarioprevistosaida !== undefined) payloadApi.horarioPrevistoSaida = dadosBanco.horarioprevistosaida;

    if (dadosBanco.checkinrealizadoem !== undefined) payloadApi.checkinRealizadoEm = dadosBanco.checkinrealizadoem;
    if (dadosBanco.checkinRealizadoEm !== undefined) payloadApi.checkinRealizadoEm = dadosBanco.checkinRealizadoEm;
    if (dadosBanco.checkoutrealizadoem !== undefined) payloadApi.checkoutRealizadoEm = dadosBanco.checkoutrealizadoem;
    if (dadosBanco.checkoutRealizadoEm !== undefined) payloadApi.checkoutRealizadoEm = dadosBanco.checkoutRealizadoEm;

    if (dadosBanco.checkinusuarioid !== undefined) payloadApi.checkinUsuarioId = dadosBanco.checkinusuarioid ? Number(dadosBanco.checkinusuarioid) : null;
    if (dadosBanco.checkinUsuarioId !== undefined) payloadApi.checkinUsuarioId = dadosBanco.checkinUsuarioId ? Number(dadosBanco.checkinUsuarioId) : null;
    if (dadosBanco.checkinusuario !== undefined && payloadApi.checkinUsuarioId === undefined) {
      const parsed = Number(dadosBanco.checkinusuario);
      payloadApi.checkinUsuarioId = isNaN(parsed) ? null : parsed;
    }

    if (dadosBanco.checkoutusuarioid !== undefined) payloadApi.checkoutUsuarioId = dadosBanco.checkoutusuarioid ? Number(dadosBanco.checkoutusuarioid) : null;
    if (dadosBanco.checkoutUsuarioId !== undefined) payloadApi.checkoutUsuarioId = dadosBanco.checkoutUsuarioId ? Number(dadosBanco.checkoutUsuarioId) : null;
    if (dadosBanco.checkoutusuario !== undefined && payloadApi.checkoutUsuarioId === undefined) {
      const parsed = Number(dadosBanco.checkoutusuario);
      payloadApi.checkoutUsuarioId = isNaN(parsed) ? null : parsed;
    }

    if (dadosBanco.codigo !== undefined) payloadApi.codigo = dadosBanco.codigo;
    if (dadosBanco.adultos !== undefined) payloadApi.adultos = Number(dadosBanco.adultos);
    if (dadosBanco.criancas !== undefined) payloadApi.criancas = Number(dadosBanco.criancas);
    if (dadosBanco.valordiaria !== undefined) payloadApi.valorDiaria = Number(dadosBanco.valordiaria);
    if (dadosBanco.saldo !== undefined) payloadApi.saldo = Number(dadosBanco.saldo);
    if (dadosBanco.observacoes !== undefined) payloadApi.observacoes = dadosBanco.observacoes;
    if (dadosBanco.observacoescheckout !== undefined) payloadApi.observacoesCheckout = dadosBanco.observacoescheckout;
    if (dadosBanco.observacoes_checkout !== undefined) payloadApi.observacoesCheckout = dadosBanco.observacoes_checkout;
    if (dadosBanco.observacoesCheckout !== undefined) payloadApi.observacoesCheckout = dadosBanco.observacoesCheckout;
    if (dadosBanco.datareserva !== undefined) payloadApi.dataReserva = dadosBanco.datareserva;

    const camposObrigatoriosFaltando =
      !payloadApi.codigo ||
      !payloadApi.quartoId ||
      !payloadApi.hospedeId ||
      !payloadApi.dataEntrada;

    if (camposObrigatoriosFaltando) {
      const resAtual = await this.obterPorId(id);
      if (resAtual.sucesso && resAtual.dados) {
        const atual = resAtual.dados as any;
        if (!payloadApi.codigo) payloadApi.codigo = atual.codigo;
        if (!payloadApi.quartoId) payloadApi.quartoId = Number(atual.quartoid ?? atual.quartoId);
        if (!payloadApi.hospedeId) payloadApi.hospedeId = Number(atual.hospedeid ?? atual.hospedeId);
        if (payloadApi.cadastroId === undefined) {
          const cid = atual.cadastroid ?? atual.cadastroId;
          payloadApi.cadastroId = cid ? Number(cid) : null;
        }
        if (payloadApi.pacoteId === undefined) {
          const pid = atual.pacoteid ?? atual.pacoteId;
          payloadApi.pacoteId = pid ? Number(pid) : null;
        }
        if (!payloadApi.dataEntrada) payloadApi.dataEntrada = atual.dataentrada ?? atual.dataEntrada;
        if (!payloadApi.dataSaida) payloadApi.dataSaida = atual.datasaida ?? atual.dataSaida;
        if (!payloadApi.dataReserva) payloadApi.dataReserva = atual.datareserva ?? atual.dataReserva ?? atual.dataentrada ?? atual.dataEntrada;
        if (!payloadApi.statusReserva) payloadApi.statusReserva = atual.statusreserva ?? atual.statusReserva ?? 'RESERVADO';
        if (!payloadApi.tipoAtendimento) payloadApi.tipoAtendimento = atual.tipoatendimento ?? atual.tipoAtendimento ?? 'HOSPEDAGEM';
        if (payloadApi.adultos === undefined) payloadApi.adultos = Number(atual.adultos ?? 1);
        if (payloadApi.criancas === undefined) payloadApi.criancas = Number(atual.criancas ?? 0);
        if (payloadApi.valorDiaria === undefined) payloadApi.valorDiaria = Number(atual.valordiaria ?? atual.valorDiaria ?? 0);
        if (payloadApi.valorTotal === undefined) payloadApi.valorTotal = Number(atual.valortotal ?? atual.valorTotal ?? 0);
        if (payloadApi.valorPago === undefined) payloadApi.valorPago = Number(atual.valorpago ?? atual.valorPago ?? 0);
        if (payloadApi.saldo === undefined) payloadApi.saldo = Number(atual.saldo ?? 0);
        if (payloadApi.formaPagamento === undefined) payloadApi.formaPagamento = atual.formapagamento ?? atual.formaPagamento ?? 'PIX';
        if (payloadApi.statusPagamento === undefined) payloadApi.statusPagamento = atual.statuspagamento ?? atual.statusPagamento ?? 'PENDENTE';
        if (payloadApi.observacoes === undefined) payloadApi.observacoes = atual.observacoes ?? '';
        if (payloadApi.observacoesCheckout === undefined) payloadApi.observacoesCheckout = atual.observacoes_checkout ?? atual.observacoesCheckout ?? '';
        if (payloadApi.horarioPrevistoChegada === undefined) payloadApi.horarioPrevistoChegada = atual.horarioprevistochegada ?? atual.horarioPrevistoChegada ?? null;
        if (payloadApi.horarioPrevistoSaida === undefined) payloadApi.horarioPrevistoSaida = atual.horarioprevistosaida ?? atual.horarioPrevistoSaida ?? null;
        if (payloadApi.checkinRealizadoEm === undefined) payloadApi.checkinRealizadoEm = atual.checkinrealizadoem ?? atual.checkinRealizadoEm ?? null;
        if (payloadApi.checkinUsuarioId === undefined) payloadApi.checkinUsuarioId = atual.checkinusuarioid ?? atual.checkinUsuarioId ?? null;
        if (payloadApi.checkoutRealizadoEm === undefined) payloadApi.checkoutRealizadoEm = atual.checkoutrealizadoem ?? atual.checkoutRealizadoEm ?? null;
        if (payloadApi.checkoutUsuarioId === undefined) payloadApi.checkoutUsuarioId = atual.checkoutusuarioid ?? atual.checkoutUsuarioId ?? null;
        if (payloadApi.ativo === undefined) payloadApi.ativo = atual.ativo ?? true;
      }
    }

    if (payloadApi.dataEntrada && String(payloadApi.dataEntrada).length === 10) {
      payloadApi.dataEntrada = `${payloadApi.dataEntrada}T12:00:00Z`;
    }
    if (payloadApi.dataSaida && String(payloadApi.dataSaida).length === 10) {
      payloadApi.dataSaida = `${payloadApi.dataSaida}T12:00:00Z`;
    }
    if (payloadApi.dataReserva && String(payloadApi.dataReserva).length === 10) {
      payloadApi.dataReserva = `${payloadApi.dataReserva}T12:00:00Z`;
    }

    if (typeof payloadApi.horarioPrevistoChegada === 'string' && payloadApi.horarioPrevistoChegada.trim().length === 5) {
      payloadApi.horarioPrevistoChegada = `${payloadApi.horarioPrevistoChegada.trim()}:00`;
    }
    if (typeof payloadApi.horarioPrevistoSaida === 'string' && payloadApi.horarioPrevistoSaida.trim().length === 5) {
      payloadApi.horarioPrevistoSaida = `${payloadApi.horarioPrevistoSaida.trim()}:00`;
    }

    const resApi = await apiCliente.put<any>('/api/reserva/put-reserva', payloadApi);
    if (resApi.sucesso && resApi.dados) {
      return {
        ...resApi,
        dados: enriquecerReserva(resApi.dados),
      };
    }
    return resApi;
  }

  public async atualizarStatus(id: number | string, status: StatusReserva): Promise<ResultadoSupabase<Reserva>> {
    if (status === 'CANCELADA') {
      const resApi = await apiCliente.patch<any>(`/api/reserva/cancelar-reserva/${id}`);
      if (resApi.sucesso && resApi.dados) {
        return { ...resApi, dados: enriquecerReserva(resApi.dados) };
      }
    }
    return this.atualizar(id, { statusreserva: status });
  }

  public async realizarCheckin(id: number | string, usuario: string): Promise<ResultadoSupabase<Reserva>> {
    const resApi = await apiCliente.patch<any>(`/api/reserva/checkin/${id}`, { usuario });
    if (resApi.sucesso && resApi.dados) {
      return { ...resApi, dados: enriquecerReserva(resApi.dados) };
    }
    return this.atualizar(id, {
      statusreserva: 'HOSPEDADO',
      checkinrealizadoem: new Date().toISOString(),
      checkinusuario: usuario,
    });
  }

  public async realizarCheckout(id: number | string, usuario: string): Promise<ResultadoSupabase<Reserva>> {
    const resApi = await apiCliente.patch<any>(`/api/reserva/checkout/${id}`, { usuario });
    if (resApi.sucesso && resApi.dados) {
      return { ...resApi, dados: enriquecerReserva(resApi.dados) };
    }
    return this.atualizar(id, {
      statusreserva: 'CONCLUIDA',
      checkoutrealizadoem: new Date().toISOString(),
      checkoutusuario: usuario,
    });
  }

  public async desativar(id: number | string): Promise<ResultadoSupabase<Reserva>> {
    const resApi = await apiCliente.patch<any>(`/api/reserva/cancelar-reserva/${id}`);
    if (resApi.sucesso && resApi.dados) {
      return { ...resApi, dados: enriquecerReserva(resApi.dados) };
    }
    return this.atualizar(id, { ativo: false });
  }

  public async excluir(id: number | string): Promise<ResultadoSupabase<boolean>> {
    const res = await apiCliente.delete<any>(`/api/reserva/delete-reserva/${id}`);
    return {
      sucesso: res.sucesso,
      dados: res.sucesso,
      erro: res.erro,
      statusHttp: res.statusHttp,
    };
  }
  public async listarConsumosPorReserva(reservaId: number | string): Promise<ResultadoSupabase<any[]>> {
    return await apiCliente.get<any[]>(`/api/reserva/${reservaId}/consumos`);
  }

  public async listarPagamentosPorReserva(reservaId: number | string): Promise<ResultadoSupabase<any[]>> {
    return await apiCliente.get<any[]>(`/api/reserva/${reservaId}/pagamentos`);
  }
}

export const reservaService = new ReservaService();