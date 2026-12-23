import React, { useState } from 'react';
import {
  Menu,
  Bell,
  Calendar as CalendarIcon,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  LogOut,
  User,
  Shield,
  KeyRound,
} from 'lucide-react';
import { useHotel } from '../../contextos/ContextoHotel';
import { ModalAlterarSenha } from '../usuario/ModalAlterarSenha';

interface BarraSuperiorProps {
  onAbrirMobile: () => void;
}

export const BarraSuperior: React.FC<BarraSuperiorProps> = ({ onAbrirMobile }) => {
  const { paginaAtual, dataSistema, usuarioAtual, reservas, navegarPara, logout, abaDashboard, setAbaDashboard } = useHotel();
  const [mostrarNotificacoes, setMostrarNotificacoes] = useState(false);
  const [mostrarMenuUsuario, setMostrarMenuUsuario] = useState(false);
  const [modalAlterarSenhaAberta, setModalAlterarSenhaAberta] = useState(false);

  const titulos: Record<string, string> = {
    dashboard: 'Dashboard',
    'relatorio-fazenda': 'Folha de Estadia (Fazenda)',
    fnrh: 'Links FNRH & Pré-Cadastros',
    'mapa-reservas': 'Mapa de Reservas',
    'status-quartos': 'Status dos Quartos',
    checkin: 'Check-in',
    checkout: 'Check-out',
    hospedes: 'Hóspedes',
    financeiro: 'Financeiro',
    loja: 'Lojinha',
    produtos: 'Produto',
    quartos: 'Quartos',
    usuarios: 'Gestão de Usuários',
    configuracoes: 'Configurações',
  };

  // Função para formatar a data atual
  const formatarDataAtual = (): string => {
    const hoje = new Date();
    const dia = hoje.getDate();
    const mes = hoje.toLocaleString('pt-BR', { month: 'long' });
    const ano = hoje.getFullYear();
    return `${dia} de ${mes} de ${ano}`;
  };

  const dataHojeStr = (dataSistema || '').slice(0, 10);
  const chegadasHoje = reservas.filter((r) =>
    (r.statusreserva === 'PRE_RESERVA' || r.statusreserva === 'RESERVADO') && (r.dataentrada || '').slice(0, 10) <= dataHojeStr
  );
  const saidasHoje = reservas.filter(
    (r) => r.statusreserva === 'HOSPEDADO' && (r.datasaida || '').slice(0, 10) <= dataHojeStr
  );

  const totalNotificacoes = chegadasHoje.length + saidasHoje.length;

 return (
    <header className="min-h-16 w-full border-b border-[#e5e7eb] bg-white flex flex-col justify-center px-4 md:px-8 sticky top-0 z-30">
      <div className="h-16 w-full flex justify-between items-center">
        {/* Esquerda: Botão Mobile + Título + Abas (Desktop) */}
        <div className="flex items-center gap-4 md:gap-6">
          <button
            onClick={onAbrirMobile}
            className="md:hidden p-2 text-[#245437] hover:bg-[#f3f4f6] rounded-lg transition-colors cursor-pointer"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-6">
            <div>
              <h2 className="font-['Manrope'] text-xl font-bold text-[#111827]">
                {titulos[paginaAtual] || 'Dashboard'}
              </h2>
            </div>

            {(paginaAtual === 'dashboard' || paginaAtual === 'relatorio-fazenda') && (
              <div className="hidden sm:flex items-center gap-5 text-sm font-medium pt-1">
                <button
                  onClick={() => {
                    setAbaDashboard('VISAO_GERAL');
                    if (paginaAtual !== 'dashboard') navegarPara('dashboard');
                  }}
                  className={`pb-4 pt-4 border-b-2 transition-colors cursor-pointer font-semibold ${
                    abaDashboard === 'VISAO_GERAL' && paginaAtual === 'dashboard'
                      ? 'border-[#245437] text-[#245437]'
                      : 'border-transparent text-[#6b7280] hover:text-[#111827]'
                  }`}
                >
                  Visão Geral
                </button>
                <button
                  onClick={() => {
                    setAbaDashboard('RELATORIO_FAZENDA');
                    if (paginaAtual !== 'dashboard') navegarPara('dashboard');
                  }}
                  className={`pb-4 pt-4 border-b-2 transition-colors cursor-pointer font-semibold flex items-center gap-1.5 ${
                    abaDashboard === 'RELATORIO_FAZENDA' || paginaAtual === 'relatorio-fazenda'
                      ? 'border-[#245437] text-[#245437]'
                      : 'border-transparent text-[#6b7280] hover:text-[#111827]'
                  }`}
                >
                  Folha de Estadia (Fazenda)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Direita: Data + Notificações + Buscar + Avatar (mantenha o bloco existente aqui) */}
        <div className="flex items-center gap-4">
          {/* ... */}
        </div>
      </div>

      {/* Abas Visão Geral / Folha de Estadia no Mobile */}
      {(paginaAtual === 'dashboard' || paginaAtual === 'relatorio-fazenda') && (
        <div className="flex sm:hidden items-center gap-5 text-xs font-semibold border-t border-[#f3f4f6] -mx-4 px-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setAbaDashboard('VISAO_GERAL');
              if (paginaAtual !== 'dashboard') navegarPara('dashboard');
            }}
            className={`py-2.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              abaDashboard === 'VISAO_GERAL' && paginaAtual === 'dashboard'
                ? 'border-[#245437] text-[#245437]'
                : 'border-transparent text-[#6b7280] hover:text-[#111827]'
            }`}
          >
            Visão Geral
          </button>
          <button
            type="button"
            onClick={() => {
              setAbaDashboard('RELATORIO_FAZENDA');
              if (paginaAtual !== 'dashboard') navegarPara('dashboard');
            }}
            className={`py-2.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              abaDashboard === 'RELATORIO_FAZENDA' || paginaAtual === 'relatorio-fazenda'
                ? 'border-[#245437] text-[#245437]'
                : 'border-transparent text-[#6b7280] hover:text-[#111827]'
            }`}
          >
            Folha de Estadia (Fazenda)
          </button>
        </div>
      )}

      <ModalAlterarSenha
        aberto={modalAlterarSenhaAberta}
        onFechar={() => setModalAlterarSenhaAberta(false)}
      />
    </header>
  );
};