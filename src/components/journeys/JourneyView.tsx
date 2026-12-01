import React, { useState } from 'react';
import { Table, Calendar, Grid, CheckCircle2, Clock, ArrowUpDown, ArrowDown, ArrowUp, PauseCircle } from 'lucide-react';
import { LeagueData, CalculatedStats, Participant, JourneyRecord } from '../../types/fantasy';

interface JourneyViewProps {
  data: LeagueData;
  stats: CalculatedStats;
}

const didNotPlay = (p: Participant, jNum: number, jRec?: JourneyRecord): boolean => {
  if (p.active !== false) return false;
  if (p.leftAfterJourney !== undefined && jNum > p.leftAfterJourney) return true;
  if (jRec?.completed && jRec.status !== 'paused' && !(p.id in (jRec.penalties || {}))) return true;
  return false;
};

export const JourneyView: React.FC<JourneyViewProps> = ({ data, stats }) => {
  const [viewMode, setViewMode] = useState<'matrix' | 'cards'>('matrix');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedJourneyNum, setSelectedJourneyNum] = useState<number>(() => {
    return stats.globalStats.lastUpdatedJourney || 1;
  });

  const totalJourneys = data.totalJourneys || 38;
  const participants = data.participants || [];
  const selectedJourney = data.journeys?.find(j => j.journey === selectedJourneyNum);

  // Sorted participants for Matrix 38J (default: desc = highest debt first)
  const sortedParticipants = [...participants].sort((a, b) => {
    const aPaid = stats.ranking.find(r => r.id === a.id)?.totalPaid || 0;
    const bPaid = stats.ranking.find(r => r.id === b.id)?.totalPaid || 0;
    if (sortOrder === 'desc') {
      return bPaid - aPaid || a.name.localeCompare(b.name);
    } else {
      return aPaid - bPaid || a.name.localeCompare(b.name);
    }
  });

  // Sorted sanctioned participants for selected journey (desc: 3€ -> 2€ -> 1€ -> 0.5€)
  const sanctionedInJourney = selectedJourney
    ? participants
        .map(p => ({
          ...p,
          amt: Number(selectedJourney.penalties?.[p.id] || 0)
        }))
        .filter(p => p.amt > 0)
        .sort((a, b) => b.amt - a.amt)
    : [];

  const safeInJourney = selectedJourney
    ? participants.filter(
        p => !didNotPlay(p, selectedJourneyNum, selectedJourney) && Number(selectedJourney.penalties?.[p.id] || 0) === 0
      )
    : [];

  const journeyPotAmount =
    selectedJourney?.completed && selectedJourney?.status !== 'paused'
      ? Object.values(selectedJourney.penalties || {}).reduce((acc, v) => acc + Number(v || 0), 0)
      : 0;

  const isLegacy9PlayerJourney = selectedJourney
    ? Object.values(selectedJourney.penalties || {}).some(v => Math.abs(Number(v) - 0.5) < 0.01)
    : false;

  return (
    <div className="space-y-4 sm:space-y-6">

      {/* Header & Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-100 flex items-center gap-2">
            {viewMode === 'matrix' ? (
              <Table className="w-5 h-5 text-amber-400" />
            ) : (
              <Calendar className="w-5 h-5 text-amber-400" />
            )}
            <span>{viewMode === 'matrix' ? 'Total 38 Jornadas' : 'Detalle de Jornada a Jornada'}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {viewMode === 'matrix'
              ? 'Visión global de todas las multas acumuladas por participante a lo largo de la temporada'
              : 'Consulta los resultados y sanciones asignadas en cada fecha disputada'}
          </p>
        </div>

        {/* View Mode Toggle Buttons */}
        <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-surface-border self-start sm:self-auto">
          <button
            onClick={() => setViewMode('matrix')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === 'matrix'
              ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
              }`}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Total 38J</span>
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${viewMode === 'cards'
              ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
              }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Por Jornada</span>
          </button>
        </div>
      </div>

      {viewMode === 'matrix' ? (
        /* 1. Full 38-Journey Matrix View */
        <div className="space-y-4">
          {/* Legend & Swipe Tip */}
          <div className="rounded-2xl bg-surface-card border border-surface-border p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="text-slate-200 font-extrabold uppercase text-[10px] tracking-wider mr-1">Leyenda:</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-500/25 text-red-300 border border-red-500/50 font-bold">
                3.00€ (8º)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-500/25 text-orange-300 border border-orange-500/50 font-bold">
                2.00€ (7º)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/25 text-amber-300 border border-amber-500/50 font-bold">
                1.00€ (6º)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-700 text-slate-200 border border-slate-600 font-bold">
                0.50€ (Hist. J1-J14)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                0.00€ (Libre)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-slate-400 border border-slate-700 font-bold">
                — (Retirado)
              </span>
            </div>
            
            {/* Sort Toggle Pill */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-amber-300 transition-colors shadow-sm active:scale-95"
                title="Cambiar ordenación por deuda total"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Ordenar: {sortOrder === 'desc' ? 'Mayor a menor' : 'Menor a mayor'}</span>
              </button>
              <div className="text-xs text-slate-300 font-medium hidden sm:flex items-center gap-1">
                <span>👉 Desliza horizontalmente</span>
              </div>
            </div>
          </div>

          {/* 38J Matrix Table */}
          <div className="rounded-2xl bg-surface-card border border-surface-border shadow-xl overflow-hidden">
            <div className="overflow-x-auto relative">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-700 bg-slate-900 text-slate-200 text-xs">
                    <th className="py-3.5 px-3.5 text-left sticky left-0 bg-slate-900 z-20 font-black shadow-[3px_0_6px_rgba(0,0,0,0.5)] min-w-[130px] sm:min-w-[150px] border-r-2 border-slate-700">
                      Participante
                    </th>
                    <th
                      onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                      className="py-3.5 px-3 text-right font-black text-amber-300 min-w-[85px] sm:min-w-[95px] border-r-2 border-slate-700 bg-slate-900 cursor-pointer hover:bg-slate-800 transition-colors select-none group"
                      title={`Ordenar por Total (${sortOrder === 'desc' ? 'mayor a menor' : 'menor a mayor'})`}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>Total</span>
                        {sortOrder === 'desc' ? (
                          <ArrowDown className="w-3.5 h-3.5 text-amber-300 group-hover:scale-110 transition-transform" />
                        ) : (
                          <ArrowUp className="w-3.5 h-3.5 text-amber-300 group-hover:scale-110 transition-transform" />
                        )}
                      </div>
                    </th>
                    {Array.from({ length: totalJourneys }, (_, i) => {
                      const jNum = i + 1;
                      const jRec = data.journeys?.find(j => j.journey === jNum);
                      const isPlayed = jRec && jRec.completed && jRec.status !== 'paused';
                      const isPaused = jRec && jRec.status === 'paused';
                      return (
                        <th
                          key={i}
                          className={`py-2.5 px-1.5 text-center min-w-[38px] sm:min-w-[44px] font-mono font-bold ${
                            isPaused
                              ? 'text-amber-300 bg-amber-500/15 border-b-2 border-amber-400'
                              : isPlayed
                              ? 'text-white bg-slate-850'
                              : 'text-slate-500 bg-slate-950/60'
                          }`}
                          title={isPaused ? `Jornada ${jNum} Pausada: ${jRec?.pausedReason || 'Partido aplazado'}` : undefined}
                        >
                          <div className="flex flex-col items-center">
                            <span className={isPlayed ? 'text-amber-300 font-black' : isPaused ? 'text-amber-300 font-black' : ''}>
                              J{jNum}
                            </span>
                            {isPaused && (
                              <span className="text-[8px] font-sans px-1 rounded bg-amber-500/30 text-amber-200 mt-0.5">
                                PAUSA
                              </span>
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {sortedParticipants.map(p => {
                    const pStats = stats.ranking.find(r => r.id === p.id);
                    const isRetired = p.active === false;
                    const isLeader = !isRetired && pStats?.rank === 1 && (pStats?.totalPaid || 0) > 0;
                    const isRata = !isRetired && pStats?.honorificTitle === 'El Rata';

                    return (
                      <tr key={p.id} className={`transition-colors ${isRetired ? 'opacity-75 bg-slate-900/40 hover:bg-slate-800/40' : 'hover:bg-slate-800/60'}`}>
                        {/* Sticky Name */}
                        <td className="py-2.5 px-3.5 sticky left-0 bg-slate-900 z-10 font-bold text-white whitespace-nowrap shadow-[3px_0_6px_rgba(0,0,0,0.5)] min-w-[130px] sm:min-w-[150px] border-r-2 border-slate-700">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center font-display font-black text-[10px] text-white shrink-0">
                              {p.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="truncate">
                              <div className="flex items-center gap-1">
                                <span className="font-bold text-white leading-tight">{p.name}</span>
                                {isRetired && (
                                  <span className="px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[9px] font-bold">
                                    Baja
                                  </span>
                                )}
                                {isLeader && <span className="text-[10px] text-amber-400 font-bold">👑</span>}
                                {isRata && <span className="text-[10px] text-emerald-400 font-bold">🛡️</span>}
                              </div>
                              {p.fantasyName && (
                                <span className="text-[10px] text-slate-400 block font-normal leading-tight truncate">
                                  {p.fantasyName}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Total Column */}
                        <td className="py-2.5 px-3 text-right font-black text-amber-300 font-display whitespace-nowrap min-w-[85px] sm:min-w-[95px] border-r-2 border-slate-700 bg-slate-900/80">
                          {pStats ? `${pStats.totalPaid.toFixed(2)}€` : '0.00€'}
                        </td>

                        {/* 38 Journey Cells */}
                        {Array.from({ length: totalJourneys }, (_, i) => {
                          const jNum = i + 1;
                          const jRec = data.journeys?.find(j => j.journey === jNum);
                          const isPaused = jRec && jRec.status === 'paused';
                          const absentRetired = didNotPlay(p, jNum, jRec);
                          const amt = (!absentRetired && jRec?.completed && !isPaused) ? Number(jRec.penalties?.[p.id] || 0) : null;

                          let cellBadge = (
                            <span className="text-slate-600 select-none text-[11px] font-bold">·</span>
                          );

                          if (isPaused) {
                            cellBadge = (
                              <span
                                className="inline-block px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-bold cursor-help"
                                title={`Jornada pausada: ${jRec?.pausedReason || 'Partido aplazado'}`}
                              >
                                ⏸️
                              </span>
                            );
                          } else if (absentRetired) {
                            cellBadge = (
                              <span
                                className="text-slate-500 select-none text-[11px] font-bold cursor-help"
                                title={`No participó (retirado tras J${p.leftAfterJourney ?? 14})`}
                              >
                                —
                              </span>
                            );
                          } else if (amt !== null) {
                            if (amt === 0) {
                              cellBadge = (
                                <span className="inline-block w-5 h-5 leading-5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black">
                                  0
                                </span>
                              );
                            } else if (amt === 3.0) {
                              cellBadge = (
                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-red-500/30 text-red-300 border border-red-500/60 text-[11px] font-black shadow-sm">
                                  3€
                                </span>
                              );
                            } else if (amt === 2.0) {
                              cellBadge = (
                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-orange-500/30 text-orange-300 border border-orange-500/60 text-[11px] font-black shadow-sm">
                                  2€
                                </span>
                              );
                            } else if (amt === 1.0) {
                              cellBadge = (
                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-amber-500/30 text-amber-300 border border-amber-500/60 text-[11px] font-black shadow-sm">
                                  1€
                                </span>
                              );
                            } else if (amt === 0.5) {
                              cellBadge = (
                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-slate-700 text-slate-100 border border-slate-500 text-[10px] font-bold">
                                  .5€
                                </span>
                              );
                            }
                          }

                          return (
                            <td key={i} className={`py-2 px-1 text-center font-mono align-middle ${isPaused ? 'bg-amber-950/10' : ''}`}>
                              {cellBadge}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* 2. Detail by Date / Journey View */
        <div className="space-y-6">
          {/* Horizontal Journey Pills Slider */}
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            {Array.from({ length: totalJourneys }, (_, i) => {
              const jNum = i + 1;
              const jRec = data.journeys?.find(j => j.journey === jNum);
              const isPlayed = jRec && jRec.completed && jRec.status !== 'paused';
              const isPaused = jRec && jRec.status === 'paused';
              const isSelected = selectedJourneyNum === jNum;

              return (
                <button
                  key={jNum}
                  onClick={() => setSelectedJourneyNum(jNum)}
                  className={`flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20 font-black scale-105'
                      : isPaused
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25'
                      : isPlayed
                      ? 'bg-slate-800 text-white border border-slate-700 hover:border-slate-500'
                      : 'bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <span>J{jNum}</span>
                  {isPaused ? (
                    <PauseCircle className={`w-3.5 h-3.5 ${isSelected ? 'text-slate-950' : 'text-amber-400'}`} />
                  ) : isPlayed ? (
                    <CheckCircle2 className={`w-3.5 h-3.5 ${isSelected ? 'text-slate-950' : 'text-emerald-400'}`} />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Journey Spotlight Card */}
          <div className="rounded-2xl bg-surface-card border border-surface-border p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-700 pb-4 mb-6">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                  {selectedJourney?.status === 'paused'
                    ? '⏸️ Jornada Pausada / Partido Aplazado'
                    : selectedJourney?.completed
                    ? 'Jornada Finalizada'
                    : 'Jornada Pendiente'}
                </span>
                <h3 className="font-display text-2xl font-black text-white">
                  Jornada {selectedJourneyNum}
                </h3>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-300 font-medium block">Bote de la Fecha</span>
                <span className="font-display text-2xl font-black text-amber-300">
                  {journeyPotAmount.toFixed(2)}€
                </span>
                {selectedJourney?.status === 'paused' && (
                  <span className="text-[10px] text-amber-400 font-bold block">En pausa</span>
                )}
              </div>
            </div>

            {selectedJourney?.status === 'paused' ? (
              <div className="py-8 px-4 sm:px-8 text-center space-y-4 rounded-2xl bg-slate-900/80 border border-amber-500/30">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center justify-center mx-auto">
                  <PauseCircle className="w-7 h-7 text-amber-400" />
                </div>
                <div className="max-w-md mx-auto">
                  <h4 className="font-display text-lg font-bold text-white">
                    Jornada Pausada por Partido Aplazado
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1">
                    {selectedJourney.pausedReason || 'Esta jornada tiene partidos pendientes de disputa. Las sanciones quedan temporalmente congeladas hasta su resolución.'}
                  </p>
                  <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-bold text-amber-300">
                    <span>🛡️ Sanciones: 0.00€ para todos hasta disputarse el encuentro</span>
                  </div>
                </div>
              </div>
            ) : selectedJourney?.completed ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Penalties List - Sorted from highest to lowest */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-200 mb-2 flex items-center justify-between">
                    <span>Sancionados en esta Jornada</span>
                    <span className="text-[10px] text-amber-300 font-bold">Ordenados de mayor a menor</span>
                  </h4>
                  {sanctionedInJourney.map(p => {
                    const amt = p.amt;
                    let badgeStyle = 'bg-slate-700 text-slate-200 border-slate-600';
                    let posLabel = isLegacy9PlayerJourney ? '6º Clasificado' : '6º (Antepenúltimo)';
                    if (amt === 3.0) {
                      badgeStyle = 'bg-red-500/25 text-red-300 border-red-500/50 font-bold';
                      posLabel = isLegacy9PlayerJourney ? '9º (Último)' : '8º (Último)';
                    } else if (amt === 2.0) {
                      badgeStyle = 'bg-orange-500/25 text-orange-300 border-orange-500/50 font-bold';
                      posLabel = isLegacy9PlayerJourney ? '8º (Penúltimo)' : '7º (Penúltimo)';
                    } else if (amt === 1.0) {
                      badgeStyle = 'bg-amber-500/25 text-amber-300 border-amber-500/50 font-bold';
                      posLabel = isLegacy9PlayerJourney ? '7º Clasificado' : '6º (Antepenúltimo)';
                    }

                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-700/80 shadow-sm"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-600 flex items-center justify-center font-display font-black text-xs text-white">
                            {p.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <strong className="text-sm text-white block font-bold">{p.name}</strong>
                              {p.fantasyName && (
                                <span className="text-xs text-slate-400">({p.fantasyName})</span>
                              )}
                              {p.active === false && (
                                <span className="px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                                  Retirado
                                </span>
                              )}
                            </div>
                            <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full border mt-0.5 ${badgeStyle}`}>
                              {posLabel}
                            </span>
                          </div>
                        </div>
                        <span className="font-display font-black text-lg text-white">
                          {amt.toFixed(2)}€
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Safe Participants */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400 mb-2">
                    Libres de Multa (0.00€)
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {safeInJourney.map(p => {
                      return (
                        <div
                          key={p.id}
                          className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/80 text-xs text-slate-200"
                        >
                          <div className="w-6 h-6 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center font-display font-bold text-[10px] text-slate-300 shrink-0">
                            {p.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="truncate min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="font-bold truncate text-white block leading-tight">{p.name}</span>
                              {p.active === false && (
                                <span className="px-1 py-0.2 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[9px] font-bold shrink-0">
                                  Retirado
                                </span>
                              )}
                            </div>
                            {p.fantasyName && (
                              <span className="text-[10px] text-slate-400 truncate block font-normal leading-tight">{p.fantasyName}</span>
                            )}
                          </div>
                          <span className="ml-auto text-emerald-400 text-xs font-black">0€</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-400">
                <Clock className="w-8 h-8 mx-auto mb-2 text-slate-500" />
                <p className="text-sm font-bold text-white">Esta jornada aún no ha sido disputada</p>
                <p className="text-xs text-slate-400 mt-1">Los datos se actualizarán cuando finalicen los partidos</p>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
