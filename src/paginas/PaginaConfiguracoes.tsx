import {
  Baby,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Mail,
  Percent,
  Phone,
  Save,
  Users,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useHotel } from '../contextos/ContextoHotel';
import { FormaPagamento } from '../tipos';

const getVal = (obj: any, campoMin: string, campoCamel: string): any => {
  if (!obj) return undefined;
  return obj[campoMin] !== undefined ? obj[campoMin] : obj[campoCamel];
};

const VALORES_PADRAO_CONFIG = {
  hotelnome: 'Hotel Fazenda Anew',
  hotellocalizacao: 'Corguinho - Mato Grosso do Sul - Brasil',
  telefonehotel: '(67) 3251-1234',
  emailhotel: 'contato@fazendaanew.com.br',
  checkintime: '09:00',
  checkouttime: '15:00',
  criancaidadelimitegratis: 5,
  criancaidadelimitemeia: 11,
  criancaidadeintegral: 12,
  criancaporcentagemmeiadiaria: 50,
  criancadescontogratuis: 100,
  capacidademaximaadultosporquarto: 4,
  capacidademaximacriancasporquarto: 3,
  formapagamentopadrao: 'PIX' as FormaPagamento,
  porcentagementradaminima: 30,
};

export const PaginaConfiguracoes: React.FC = () => {
  const { configuracoes, salvarConfiguracoes } = useHotel();

  const [nomeHotel, setNomeHotel] = useState<string>(VALORES_PADRAO_CONFIG.hotelnome);
  const [localizacao, setLocalizacao] = useState<string>(VALORES_PADRAO_CONFIG.hotellocalizacao);
  const [telefoneHotel, setTelefoneHotel] = useState<string>(VALORES_PADRAO_CONFIG.telefonehotel);
  const [emailHotel, setEmailHotel] = useState<string>(VALORES_PADRAO_CONFIG.emailhotel);

  const [checkinHora, setCheckinHora] = useState<string>(VALORES_PADRAO_CONFIG.checkintime);
  const [checkoutHora, setCheckoutHora] = useState<string>(VALORES_PADRAO_CONFIG.checkouttime);

  const [criancaLimiteGratis, setCriancaLimiteGratis] = useState<number>(VALORES_PADRAO_CONFIG.criancaidadelimitegratis);
  const [criancaLimiteMeia, setCriancaLimiteMeia] = useState<number>(VALORES_PADRAO_CONFIG.criancaidadelimitemeia);
  const [criancaLimiteIntegral, setCriancaLimiteIntegral] = useState<number>(VALORES_PADRAO_CONFIG.criancaidadeintegral);
  const [criancaPorcentagemMeia, setCriancaPorcentagemMeia] = useState<number>(
    VALORES_PADRAO_CONFIG.criancaporcentagemmeiadiaria
  );
  const [criancaDescontoGratis, setCriancaDescontoGratis] = useState<number>(
    VALORES_PADRAO_CONFIG.criancadescontogratuis
  );

  const [capacidadeMaxAdultos, setCapacidadeMaxAdultos] = useState<number>(
    VALORES_PADRAO_CONFIG.capacidademaximaadultosporquarto
  );
  const [capacidadeMaxCriancas, setCapacidadeMaxCriancas] = useState<number>(
    VALORES_PADRAO_CONFIG.capacidademaximacriancasporquarto
  );

  const [formaPagamentoPadrao, setFormaPagamentoPadrao] = useState<FormaPagamento>(
    VALORES_PADRAO_CONFIG.formapagamentopadrao
  );
  const [porcentagemEntradaMinima, setPorcentagemEntradaMinima] = useState<number>(
    VALORES_PADRAO_CONFIG.porcentagementradaminima
  );

  const [feedback, setFeedback] = useState<string | null>(null);
  const [salvando, setSalvando] = useState<boolean>(false);

  useEffect(() => {
    if (!configuracoes) return;

    setNomeHotel(getVal(configuracoes, 'hotelnome', 'hotelNome') ?? VALORES_PADRAO_CONFIG.hotelnome);
    setLocalizacao(getVal(configuracoes, 'hotellocalizacao', 'hotelLocalizacao') ?? VALORES_PADRAO_CONFIG.hotellocalizacao);
    setTelefoneHotel(getVal(configuracoes, 'telefonehotel', 'telefoneHotel') ?? VALORES_PADRAO_CONFIG.telefonehotel);
    setEmailHotel(getVal(configuracoes, 'emailhotel', 'emailHotel') ?? VALORES_PADRAO_CONFIG.emailhotel);

    setCheckinHora(getVal(configuracoes, 'checkintime', 'checkinTime') ?? VALORES_PADRAO_CONFIG.checkintime);
    setCheckoutHora(getVal(configuracoes, 'checkouttime', 'checkoutTime') ?? VALORES_PADRAO_CONFIG.checkouttime);

    const limGratis = getVal(configuracoes, 'criancaidadelimitegratis', 'criancaIdadeLimiteGratis');
    setCriancaLimiteGratis(limGratis !== undefined ? Number(limGratis) : VALORES_PADRAO_CONFIG.criancaidadelimitegratis);

    const limMeia = getVal(configuracoes, 'criancaidadelimitemeia', 'criancaIdadeLimiteMeia');
    setCriancaLimiteMeia(limMeia !== undefined ? Number(limMeia) : VALORES_PADRAO_CONFIG.criancaidadelimitemeia);

    const limInt = getVal(configuracoes, 'criancaidadeintegral', 'criancaIdadeIntegral');
    setCriancaLimiteIntegral(limInt !== undefined ? Number(limInt) : VALORES_PADRAO_CONFIG.criancaidadeintegral);

    const pctMeia = getVal(configuracoes, 'criancaporcentagemmeiadiaria', 'criancaPorcentagemMeiaDiaria');
    setCriancaPorcentagemMeia(pctMeia !== undefined ? Number(pctMeia) : VALORES_PADRAO_CONFIG.criancaporcentagemmeiadiaria);

    const descGratis = getVal(configuracoes, 'criancadescontogratuis', 'criancaDescontoGratuis');
    setCriancaDescontoGratis(descGratis !== undefined ? Number(descGratis) : VALORES_PADRAO_CONFIG.criancadescontogratuis);

    const maxAdultos = getVal(configuracoes, 'capacidademaximaadultosporquarto', 'capacidadeMaximaAdultosPorQuarto');
    setCapacidadeMaxAdultos(
      maxAdultos !== undefined ? Number(maxAdultos) : VALORES_PADRAO_CONFIG.capacidademaximaadultosporquarto
    );

    const maxCriancas = getVal(configuracoes, 'capacidademaximacriancasporquarto', 'capacidadeMaximaCriancasPorQuarto');
    setCapacidadeMaxCriancas(
      maxCriancas !== undefined ? Number(maxCriancas) : VALORES_PADRAO_CONFIG.capacidademaximacriancasporquarto
    );

    const formaPag = getVal(configuracoes, 'formapagamentopadrao', 'formaPagamentoPadrao');
    if (formaPag) {
      setFormaPagamentoPadrao(formaPag as FormaPagamento);
    }

    const pctEntrada = getVal(configuracoes, 'porcentagementradaminima', 'porcentagemEntradaMinima');
    setPorcentagemEntradaMinima(
      pctEntrada !== undefined ? Number(pctEntrada) : VALORES_PADRAO_CONFIG.porcentagementradaminima
    );
  }, [configuracoes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setFeedback(null);

    try {
      const payload = {
        hotelnome: nomeHotel,
        hotellocalizacao: localizacao,
        telefonehotel: telefoneHotel,
        emailhotel: emailHotel,
        checkintime: checkinHora,
        checkouttime: checkoutHora,
        criancaidadelimitegratis: criancaLimiteGratis,
        criancaidadelimitemeia: criancaLimiteMeia,
        criancaidadeintegral: criancaLimiteIntegral,
        criancaporcentagemmeiadiaria: criancaPorcentagemMeia,
        criancadescontogratuis: criancaDescontoGratis,
        capacidademaximaadultosporquarto: capacidadeMaxAdultos,
        capacidademaximacriancasporquarto: capacidadeMaxCriancas,
        formapagamentopadrao: formaPagamentoPadrao,
        porcentagementradaminima: porcentagemEntradaMinima,
      };

      await salvarConfiguracoes(payload);
      setFeedback('Configurações atualizadas com sucesso!');
      setTimeout(() => setFeedback(null), 4000);
    } catch {
      setFeedback('Erro ao salvar as configurações.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Cabeçalho */}
      <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-['Manrope'] text-xl font-bold text-[#191c1d]">
              Configurações do Sistema
            </h1>
            <span className="text-xs font-bold text-[#053d1e] bg-[#e6f4ea] px-2.5 py-0.5 rounded-full border border-[#b8f0c2]">
              Administração
            </span>
          </div>
          <p className="text-xs text-[#717971] mt-1">
            Parâmetros de horários, regras para crianças, capacidade dos quartos e políticas da propriedade.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="bg-[#b8f0c2] text-[#00210d] px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2 border border-[#92c89d] shadow-xs">
          <CheckCircle2 className="w-5 h-5 text-[#053d1e] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Formulário Principal de Configurações */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 2. IDENTIFICAÇÃO & LOCALIZAÇÃO OFICIAL */}
        <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#e1e3e4]">
            <Building2 className="w-5 h-5 text-[#053d1e]" />
            <h3 className="font-['Manrope'] text-base font-bold text-[#191c1d]">
              Identificação & Localização Oficial
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                Nome da Propriedade
              </label>
              <input
                type="text"
                required
                value={nomeHotel}
                onChange={(e) => setNomeHotel(e.target.value)}
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-[#f8f9fa] font-bold text-[#191c1d]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                Localização (Município / Estado / País)
              </label>
              <input
                type="text"
                required
                value={localizacao}
                onChange={(e) => setLocalizacao(e.target.value)}
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-[#f8f9fa]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                <Phone className="w-3.5 h-3.5 inline mr-1 text-[#717971]" />
                Telefone da Fazenda
              </label>
              <input
                type="text"
                value={telefoneHotel}
                onChange={(e) => setTelefoneHotel(e.target.value)}
                placeholder="(67) 3251-1234"
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-[#f8f9fa]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                <Mail className="w-3.5 h-3.5 inline mr-1 text-[#717971]" />
                E-mail de Contato
              </label>
              <input
                type="email"
                value={emailHotel}
                onChange={(e) => setEmailHotel(e.target.value)}
                placeholder="contato@fazendaanew.com.br"
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-[#f8f9fa]"
              />
            </div>
          </div>
        </div>

        {/* 3. HORÁRIOS PADRÃO */}
        <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#e1e3e4]">
            <Clock className="w-5 h-5 text-[#053d1e]" />
            <h3 className="font-['Manrope'] text-base font-bold text-[#191c1d]">
              Regras de Horários Oficiais
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                Horário Padrão de Check-in (Entrada)
              </label>
              <input
                type="time"
                value={checkinHora}
                onChange={(e) => setCheckinHora(e.target.value)}
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-[#f8f9fa] font-bold"
              />
              <p className="text-[11px] text-[#717971] mt-1">
                Horário padrão sugerido ao criar novas reservas (padrão: 09:00).
              </p>
            </div>
            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                Horário Padrão de Check-out (Saída)
              </label>
              <input
                type="time"
                value={checkoutHora}
                onChange={(e) => setCheckoutHora(e.target.value)}
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-[#f8f9fa] font-bold"
              />
              <p className="text-[11px] text-[#717971] mt-1">
                Horário limite para liberação e desocupação do quarto (padrão: 15:00).
              </p>
            </div>
          </div>
        </div>

        {/* 4. REGRAS DE DESCONTO PARA CRIANÇAS */}
        <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#e1e3e4]">
            <Baby className="w-5 h-5 text-[#053d1e]" />
            <h3 className="font-['Manrope'] text-base font-bold text-[#191c1d]">
              Regras de Desconto para Crianças
            </h3>
            <span className="text-[10px] font-bold text-[#735c00] bg-[#ffe088] px-2 py-0.5 rounded-full ml-auto">
              Política de Preços
            </span>
          </div>

          <div className="bg-[#f8f9fa] border border-[#e1e3e4] rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#414941] mb-1">
                  <span className="text-[#137333]">🟢</span> Idade Máxima para Grátis
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="17"
                    value={criancaLimiteGratis}
                    onChange={(e) => setCriancaLimiteGratis(Number(e.target.value))}
                    className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-white font-bold"
                  />
                  <span className="text-[#717971] whitespace-nowrap">anos</span>
                </div>
                <p className="text-[11px] text-[#717971] mt-1">
                  Crianças de 0 a {criancaLimiteGratis} anos não pagam
                </p>
              </div>

              <div>
                <label className="block font-semibold text-[#414941] mb-1">
                  <span className="text-[#eaa300]">🟡</span> Idade Máxima para Meia
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="17"
                    value={criancaLimiteMeia}
                    onChange={(e) => setCriancaLimiteMeia(Number(e.target.value))}
                    className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-white font-bold"
                  />
                  <span className="text-[#717971] whitespace-nowrap">anos</span>
                </div>
                <p className="text-[11px] text-[#717971] mt-1">
                  Crianças de {criancaLimiteGratis + 1} a {criancaLimiteMeia} anos pagam meia
                </p>
              </div>

              <div>
                <label className="block font-semibold text-[#414941] mb-1">
                  <span className="text-[#ba1a1a]">🔴</span> Idade Integral (Adulto)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="17"
                    value={criancaLimiteIntegral}
                    onChange={(e) => setCriancaLimiteIntegral(Number(e.target.value))}
                    className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-white font-bold"
                  />
                  <span className="text-[#717971] whitespace-nowrap">anos</span>
                </div>
                <p className="text-[11px] text-[#717971] mt-1">
                  A partir de {criancaLimiteIntegral} anos paga valor integral
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-[#e1e3e4]">
              <div>
                <label className="block font-semibold text-[#414941] mb-1">
                  <Percent className="w-3.5 h-3.5 inline text-[#eaa300]" /> Porcentagem da Meia-diária
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={criancaPorcentagemMeia}
                    onChange={(e) => setCriancaPorcentagemMeia(Number(e.target.value))}
                    className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-white font-bold"
                  />
                  <span className="text-[#717971]">%</span>
                </div>
                <p className="text-[11px] text-[#717971] mt-1">
                  Crianças na faixa de meia pagam {criancaPorcentagemMeia}% do valor da diária
                </p>
              </div>

              <div>
                <label className="block font-semibold text-[#414941] mb-1">
                  <Percent className="w-3.5 h-3.5 inline text-[#137333]" /> Desconto para Grátis
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={criancaDescontoGratis}
                    disabled
                    className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-[#f3f4f5] font-bold text-[#137333]"
                  />
                  <span className="text-[#717971]">%</span>
                </div>
                <p className="text-[11px] text-[#717971] mt-1">
                  Desconto fixo de {criancaDescontoGratis}% para crianças grátis
                </p>
              </div>
            </div>

            <div className="bg-[#e6f4ea] border border-[#b8f0c2] rounded-lg p-3 text-xs">
              <p className="font-bold text-[#053d1e]">📋 Resumo das Regras:</p>
              <ul className="list-disc list-inside text-[#414941] mt-1 space-y-0.5">
                <li>
                  <span className="text-[#137333] font-bold">Grátis:</span> 0 a {criancaLimiteGratis} anos{' '}
                  <span className="text-[#717971] ml-1">(desconto de {criancaDescontoGratis}%)</span>
                </li>
                <li>
                  <span className="text-[#eaa300] font-bold">Meia-diária:</span> {criancaLimiteGratis + 1} a{' '}
                  {criancaLimiteMeia} anos{' '}
                  <span className="text-[#717971] ml-1">({criancaPorcentagemMeia}% do valor)</span>
                </li>
                <li>
                  <span className="text-[#ba1a1a] font-bold">Integral:</span> A partir de{' '}
                  {criancaLimiteIntegral} anos{' '}
                  <span className="text-[#717971] ml-1">(100% do valor da diária)</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* 5. CAPACIDADE DOS QUARTOS */}
        <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#e1e3e4]">
            <Users className="w-5 h-5 text-[#053d1e]" />
            <h3 className="font-['Manrope'] text-base font-bold text-[#191c1d]">
              Capacidade Máxima dos Quartos
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                Máximo de Adultos por Quarto
              </label>
              <input
                type="number"
                min="1"
                max="6"
                value={capacidadeMaxAdultos}
                onChange={(e) => setCapacidadeMaxAdultos(Number(e.target.value))}
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-white font-bold"
              />
              <p className="text-[11px] text-[#717971] mt-1">
                Quantos adultos podem ficar em um único quarto
              </p>
            </div>
            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                Máximo de Crianças por Quarto
              </label>
              <input
                type="number"
                min="0"
                max="4"
                value={capacidadeMaxCriancas}
                onChange={(e) => setCapacidadeMaxCriancas(Number(e.target.value))}
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-white font-bold"
              />
              <p className="text-[11px] text-[#717971] mt-1">
                Quantas crianças podem ficar em um único quarto
              </p>
            </div>
          </div>
        </div>

        {/* 6. CONFIGURAÇÕES DE PAGAMENTO */}
        <div className="bg-white border border-[#c1c9bf] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#e1e3e4]">
            <CreditCard className="w-5 h-5 text-[#053d1e]" />
            <h3 className="font-['Manrope'] text-base font-bold text-[#191c1d]">
              Configurações de Pagamento
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                Forma de Pagamento Padrão
              </label>
              <select
                value={formaPagamentoPadrao}
                onChange={(e) => setFormaPagamentoPadrao(e.target.value as FormaPagamento)}
                className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-white font-bold"
              >
                <option value="PIX">PIX</option>
                <option value="BOLETO">Boleto Bancário</option>
                <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                <option value="CARTAO_DEBITO">Cartão de Débito</option>
                <option value="DINHEIRO">Dinheiro</option>
                <option value="TRANSFERENCIA">Transferência Bancária</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#414941] mb-1">
                Porcentagem Mínima de Entrada
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={porcentagemEntradaMinima}
                  onChange={(e) => setPorcentagemEntradaMinima(Number(e.target.value))}
                  className="w-full p-2.5 border border-[#c1c9bf] rounded-lg bg-white font-bold"
                />
                <span className="text-[#717971]">%</span>
              </div>
              <p className="text-[11px] text-[#717971] mt-1">
                Percentual mínimo a ser pago no momento da reserva
              </p>
            </div>
          </div>
        </div>

        {/* Botão de Salvar Alterações */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={salvando}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#053d1e] px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#043017] transition-all disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {salvando ? 'Salvando Alterações...' : 'Salvar Alterações'}
          </button>
        </div>
      </form>
    </div>
  );
};