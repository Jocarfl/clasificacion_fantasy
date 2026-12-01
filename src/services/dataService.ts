import {
  LeagueData,
  CalculatedStats,
  ParticipantStats,
  GlobalStats,
  JourneyRecord,
  SettlementBlock,
  CalculatedSettlement,
  SettlementPlayerDetail
} from '../types/fantasy';

export class DataService {
  /**
   * Computes complete stats, debt totals, ranking, badges, and 4-journey settlement payments.
   */
  static calculateStats(data: LeagueData): CalculatedStats {
    const participants = data.participants || [];
    const journeys = (data.journeys || []).filter(j => j.completed && j.status !== 'paused');
    const pausedJourneys = (data.journeys || []).filter(j => j.status === 'paused').map(j => j.journey);
    const totalJourneysCount = data.totalJourneys || 38;
    const fixedJourneyPot = data.rules?.journeyPot ?? 6.00;

    const participantMap = new Map<string, ParticipantStats>();
    participants.forEach(p => {
      participantMap.set(p.id, {
        id: p.id,
        name: p.name,
        fantasyName: p.fantasyName || '',
        avatar: p.avatar || '⚽',
        active: p.active !== false,
        leftAfterJourney: p.leftAfterJourney,
        totalPaid: 0,
        percentageOfPot: 0,
        rank: 0,
        honorificTitle: '',
        badge: '',
        penaltyCounts: { p3: 0, p2: 0, p1: 0, p05: 0 },
        history: [],
        cumulativeHistory: [],
        totalSettledPaid: 0,
        totalSettledPending: 0,
        isUpToDate: true
      });
    });

    // Sort journeys chronologically
    journeys.sort((a, b) => a.journey - b.journey);

    journeys.forEach(j => {
      participants.forEach(p => {
        const stats = participantMap.get(p.id)!;
        const amount = Number(j.penalties?.[p.id] || 0);
        stats.history.push(amount);
        stats.totalPaid += amount;
        stats.cumulativeHistory.push(stats.totalPaid);

        if (Math.abs(amount - 3.00) < 0.01) stats.penaltyCounts.p3++;
        else if (Math.abs(amount - 2.00) < 0.01) stats.penaltyCounts.p2++;
        else if (Math.abs(amount - 1.00) < 0.01) stats.penaltyCounts.p1++;
        else if (Math.abs(amount - 0.50) < 0.01) stats.penaltyCounts.p05++;
      });
    });

    const totalPot = Array.from(participantMap.values()).reduce((sum, p) => sum + p.totalPaid, 0);

    // 4-Journey Settlement Blocks Calculation
    const normalizedSettlements = data.settlements && data.settlements.length > 0
      ? (Array.isArray(data.settlements[0]) ? (data.settlements as unknown as SettlementBlock[][]).flat() : data.settlements)
      : null;
    const settlementBlocks: SettlementBlock[] = normalizedSettlements && normalizedSettlements.length > 0
      ? normalizedSettlements
      : Array.from({ length: Math.ceil(totalJourneysCount / 4) }, (_, idx) => {
          const start = idx * 4 + 1;
          const end = Math.min(totalJourneysCount, (idx + 1) * 4);
          return {
            id: `tramo-${idx + 1}`,
            label: `Tramo ${idx + 1} (J${start} - J${end})`,
            startJourney: start,
            endJourney: end,
            paidStatus: {}
          };
        });

    let totalCollectedInBank = 0;
    let totalPendingCollection = 0;

    const calculatedSettlements: CalculatedSettlement[] = settlementBlocks.map(block => {
      const blockJourneys = journeys.filter(
        j => j.journey >= block.startJourney && j.journey <= block.endJourney
      );
      const expectedJourneysCount = block.endJourney - block.startJourney + 1;
      const isCompleted = blockJourneys.length === expectedJourneysCount;
      const isInProgress = blockJourneys.length > 0 && !isCompleted;

      let totalBlockDebt = 0;
      let totalBlockCollected = 0;

      const blockParticipants = participants.filter(
        p => !(p.active === false && p.leftAfterJourney !== undefined && block.startJourney > p.leftAfterJourney)
      );

      const playerDetails: SettlementPlayerDetail[] = blockParticipants.map(p => {
        let debtInBlock = 0;
        blockJourneys.forEach(j => {
          debtInBlock += Number(j.penalties?.[p.id] || 0);
        });

        const paid = debtInBlock === 0 ? true : (block.paidStatus?.[p.id] ?? false);

        totalBlockDebt += debtInBlock;
        if (paid) {
          totalBlockCollected += debtInBlock;
          participantMap.get(p.id)!.totalSettledPaid += debtInBlock;
        } else {
          // If block has activity, count as pending
          if (debtInBlock > 0) {
            participantMap.get(p.id)!.totalSettledPending += debtInBlock;
            participantMap.get(p.id)!.isUpToDate = false;
          }
        }

        return {
          id: p.id,
          name: p.name,
          fantasyName: p.fantasyName,
          avatar: p.avatar,
          active: p.active !== false,
          leftAfterJourney: p.leftAfterJourney,
          debtInBlock,
          paid
        };
      });

      playerDetails.sort((a, b) => b.debtInBlock - a.debtInBlock || a.name.localeCompare(b.name));

      const totalBlockPending = Math.max(0, totalBlockDebt - totalBlockCollected);
      totalCollectedInBank += totalBlockCollected;
      totalPendingCollection += totalBlockPending;

      return {
        id: block.id,
        label: block.label || `Tramo (J${block.startJourney} - J${block.endJourney})`,
        startJourney: block.startJourney,
        endJourney: block.endJourney,
        isCompleted,
        isInProgress,
        totalBlockDebt,
        totalBlockCollected,
        totalBlockPending,
        players: playerDetails
      };
    });

    const ranking = Array.from(participantMap.values()).map(p => {
      p.percentageOfPot = totalPot > 0 ? (p.totalPaid / totalPot) * 100 : 0;
      return p;
    });

    ranking.sort((a, b) => {
      if (b.totalPaid !== a.totalPaid) return b.totalPaid - a.totalPaid;
      if (b.penaltyCounts.p3 !== a.penaltyCounts.p3) return b.penaltyCounts.p3 - a.penaltyCounts.p3;
      if (a.active !== b.active) return Number(b.active) - Number(a.active);
      return a.name.localeCompare(b.name);
    });

    const activeRanking = ranking.filter(p => p.active);
    const maxPaidActive = activeRanking.length > 0 ? activeRanking[0].totalPaid : 0;
    const minPaidActive = activeRanking.length > 0 ? activeRanking[activeRanking.length - 1].totalPaid : 0;

    let activeRankCounter = 0;
    ranking.forEach(p => {
      if (!p.active) {
        p.rank = 0;
        p.honorificTitle = 'Retirado';
        p.badge = '—';
        return;
      }

      activeRankCounter++;
      p.rank = activeRankCounter;
      if (activeRankCounter === 1 && p.totalPaid > 0) {
        p.honorificTitle = 'Paga la coca';
        p.badge = '🥇 1º';
      } else if (activeRankCounter === 2) {
        p.badge = '🥈 2º';
      } else if (activeRankCounter === 3) {
        p.badge = '🥉 3º';
      } else if (activeRankCounter === activeRanking.length || p.totalPaid === minPaidActive) {
        if (p.totalPaid === 0 || activeRankCounter === activeRanking.length) {
          p.honorificTitle = 'El Rata';
          p.badge = `🛡️ ${p.rank}º`;
        } else {
          p.badge = `${p.rank}º`;
        }
      } else {
        p.badge = `${p.rank}º`;
      }
    });

    const computedJourneys = journeys.length;
    const remainingJourneys = Math.max(0, totalJourneysCount - computedJourneys);
    const estimatedFinalPot = totalPot + remainingJourneys * fixedJourneyPot;
    const averagePerJourney = computedJourneys > 0 ? totalPot / computedJourneys : fixedJourneyPot;
    const progressPercent = estimatedFinalPot > 0 ? Math.min(100, (totalPot / estimatedFinalPot) * 100) : 0;

    const leader = activeRanking.find(p => p.totalPaid === maxPaidActive && p.totalPaid > 0);
    const ratas = activeRanking.filter(p => p.totalPaid === minPaidActive);

    const globalStats: GlobalStats = {
      totalPot,
      estimatedFinalPot,
      computedJourneys,
      remainingJourneys,
      totalJourneysCount,
      averagePerJourney,
      progressPercent,
      totalCollectedInBank,
      totalPendingCollection,
      leader: leader ? { name: leader.name, amount: leader.totalPaid, avatar: leader.avatar } : null,
      ratas: ratas.map(r => ({ name: r.name, amount: r.totalPaid, avatar: r.avatar })),
      lastUpdatedJourney: computedJourneys > 0 ? journeys[journeys.length - 1].journey : 0,
      pausedJourneys
    };

    return {
      ranking,
      globalStats,
      journeyData: journeys,
      settlements: calculatedSettlements
    };
  }

  /**
   * Generates a clean WhatsApp summary.
   */
  static generateWhatsAppSummary(data: LeagueData, targetJourney: number | null = null): string {
    const { ranking, globalStats, journeyData } = this.calculateStats(data);
    const jNum = targetJourney || globalStats.lastUpdatedJourney;
    const specificJourney = journeyData.find(j => j.journey === jNum);

    let text = `🏆 *LIGA FANTASY 2026-2027*\n`;
    text += `💰 *CONTROL DE MULTAS Y BOTE*\n`;
    text += `─────────────────────────\n\n`;

    const rawJourney = data.journeys?.find(j => j.journey === jNum);

    if (rawJourney?.status === 'paused') {
      text += `⏸️ *JORNADA ${jNum} PAUSADA POR PARTIDO APLAZADO*\n`;
      if (rawJourney.pausedReason) {
        text += `ℹ️ _${rawJourney.pausedReason}_\n`;
      }
      text += `Las sanciones y multas quedan temporalmente congeladas hasta que se dispute el encuentro pendiente.\n\n`;
    } else if (specificJourney) {
      text += `📅 *MULTAS JORNADA ${jNum}*\n`;
      const penaltiesList: { name: string; fantasyName?: string; amount: number; label: string }[] = [];
      const isLegacy9Player = Object.values(specificJourney.penalties).some(v => Math.abs(Number(v) - 0.5) < 0.01);
      Object.entries(specificJourney.penalties).forEach(([id, amt]) => {
        if (amt > 0) {
          const participant = data.participants.find(p => p.id === id);
          let label = isLegacy9Player ? '⚪ 6º (0.50€)' : '🟡 6º (1.00€)';
          if (isLegacy9Player) {
            if (amt === 3.0) label = '🔴 9º (3.00€)';
            else if (amt === 2.0) label = '🟠 8º (2.00€)';
            else if (amt === 1.0) label = '🟡 7º (1.00€)';
          } else {
            if (amt === 3.0) label = '🔴 8º (3.00€)';
            else if (amt === 2.0) label = '🟠 7º (2.00€)';
            else if (amt === 1.0) label = '🟡 6º (1.00€)';
          }
          penaltiesList.push({
            name: participant?.name || id,
            fantasyName: participant?.fantasyName,
            amount: amt,
            label
          });
        }
      });
      penaltiesList.sort((a, b) => b.amount - a.amount);

      penaltiesList.forEach(p => {
        const fantasyStr = p.fantasyName ? ` (${p.fantasyName})` : '';
        text += `${p.label} ➔ *${p.name}*${fantasyStr}\n`;
      });
      text += `\n`;
    }

    text += `👑 *TOP CLASIFICACIÓN BOTE (J${globalStats.computedJourneys}/${globalStats.totalJourneysCount})*\n`;
    ranking.forEach(p => {
      const fantasyStr = p.fantasyName ? ` (${p.fantasyName})` : '';
      if (!p.active) {
        text += `🚪 *${p.name}*${fantasyStr} _(Retirado${p.leftAfterJourney ? ` J${p.leftAfterJourney}` : ''})_: ${p.totalPaid.toFixed(2)}€\n`;
        return;
      }

      let icon = `${p.rank}º`;
      if (p.rank === 1) icon = '🥇 1º';
      else if (p.rank === 2) icon = '🥈 2º';
      else if (p.rank === 3) icon = '🥉 3º';

      text += `${icon} *${p.name}*${fantasyStr}: ${p.totalPaid.toFixed(2)}€\n`;
    });

    text += `\n📊 *BOTE ACUMULADO:* ${globalStats.totalPot.toFixed(2)}€ / ${globalStats.estimatedFinalPot.toFixed(0)}€ (${globalStats.progressPercent.toFixed(1)}%)\n`;
    if (globalStats.pausedJourneys.length > 0) {
      text += `⚠️ *Nota:* Jornada ${globalStats.pausedJourneys.join(', ')} pausada por partido aplazado (sanciones congeladas).\n`;
    }
    text += `\n🌐 https://jocarfl.github.io/clasificacion_fantasy/\n`;

    return text;
  }

  /**
   * Generates a simplified payment reminder summary for WhatsApp for a specific 4-journey settlement block.
   */
  static generatePaymentWhatsAppSummary(data: LeagueData, blockId?: string): string {
    const { settlements } = this.calculateStats(data);
    const targetBlock = blockId
      ? settlements.find(s => s.id === blockId)
      : settlements.find(s => s.isInProgress || s.isCompleted) || settlements[0];

    if (!targetBlock) return '';

    // Filtrar participantes con deuda en este tramo
    const playersWithDebt = targetBlock.players.filter(p => p.debtInBlock > 0);

    let text = `📢 *PAGOS FANTASY - ${targetBlock.label.toUpperCase()}*\n\n`;

    playersWithDebt.forEach(p => {
      const icon = p.paid ? '✅' : '❌';
      const fantasyStr = p.fantasyName ? ` (${p.fantasyName})` : '';
      const retiredTag = !p.active ? ' _(Retirado)_' : '';
      text += `${icon} *${p.name}*${fantasyStr}${retiredTag}: ${p.debtInBlock.toFixed(2)}€\n`;
    });

    text += `\n📲 *Bizum a Josep*\n`;
    text += `🌐 https://jocarfl.github.io/clasificacion_fantasy/`;

    return text.trimEnd();
  }

  /**
   * Generates an individual payment reminder for WhatsApp for a specific player.
   */
  static generateIndividualPaymentReminder(
    playerName: string,
    debtInBlock: number,
    blockLabel: string,
    totalAccumulatedDebt: number
  ): string {
    let text = `👋 Hola *${playerName}*!\n\n`;
    text += `Te paso el importe pendiente del bote de la Fantasy:\n`;
    text += `💰 *${debtInBlock.toFixed(2)}€* correspondientes a *${blockLabel}*.\n\n`;
    if (totalAccumulatedDebt > debtInBlock) {
      text += `_(Llevas un total acumulado de sanciones de ${totalAccumulatedDebt.toFixed(2)}€ en la temporada)_\n\n`;
    }
    text += `Por favor, haz la transferencia/Bizum cuando puedas para dejar el tramo al día. ¡Gracias! ⚽🍻`;
    return text;
  }

  /**
   * Generates a clean formatted JSON snippet for a journey ready to paste in GitHub.
   */
  static generateJourneyJsonSnippet(
    journeyNum: number,
    penalties: Record<string, number>,
    dateStr: string,
    isPaused: boolean = false,
    pausedReason: string = ''
  ): string {
    const record: JourneyRecord = {
      journey: journeyNum,
      date: dateStr || new Date().toISOString().split('T')[0],
      completed: !isPaused,
      status: isPaused ? 'paused' : 'completed',
      ...(isPaused && pausedReason ? { pausedReason } : {}),
      penalties
    };
    return JSON.stringify(record, null, 2);
  }
}
