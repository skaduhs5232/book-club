import type { ClubMember } from "@/types/club";

export type ReadingStage =
  | "Na largada"
  | "Começando"
  | "No meio"
  | "Quase lá"
  | "Concluído";

export function calculateProgressPercent(
  currentPage: number,
  totalPages: number
): number {
  if (!Number.isFinite(totalPages) || totalPages <= 0) return 0;
  if (!Number.isFinite(currentPage) || currentPage <= 0) return 0;
  const raw = (currentPage / totalPages) * 100;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

export function clampPage(page: number, totalPages: number): number {
  if (!Number.isFinite(page)) return 0;
  const max = Math.max(1, Math.floor(totalPages || 1));
  return Math.min(max, Math.max(0, Math.floor(page)));
}

export function getReadingStageLabel(percent: number): ReadingStage {
  const safe = Math.min(100, Math.max(0, percent));
  if (safe === 0) return "Na largada";
  if (safe >= 100) return "Concluído";
  if (safe < 30) return "Começando";
  if (safe < 70) return "No meio";
  return "Quase lá";
}

export interface TrackCluster {
  id: string;
  anchorPercent: number;
  members: ClubMember[];
}

/**
 * Groups participants whose horizontal positions on the collective reading bar
 * are within `thresholdPercent` (default 4.5%) so avatars never overlap illegibly.
 */
export function clusterTrackParticipants(
  members: ClubMember[],
  thresholdPercent = 4.5
): TrackCluster[] {
  if (members.length === 0) return [];

  const sorted = [...members].sort((a, b) => {
    if (a.progressPercent !== b.progressPercent) {
      return a.progressPercent - b.progressPercent;
    }
    return a.displayName.localeCompare(b.displayName, "pt-BR");
  });

  const clusters: TrackCluster[] = [];

  for (const member of sorted) {
    const pct = Math.min(100, Math.max(0, member.progressPercent));
    const last = clusters[clusters.length - 1];

    if (last && Math.abs(pct - last.anchorPercent) <= thresholdPercent) {
      last.members.push(member);
      const sum = last.members.reduce(
        (acc, item) => acc + Math.min(100, Math.max(0, item.progressPercent)),
        0
      );
      last.anchorPercent = Math.round((sum / last.members.length) * 10) / 10;
    } else {
      clusters.push({
        id: `cluster-${member.uid}`,
        anchorPercent: pct,
        members: [member],
      });
    }
  }

  return clusters;
}

export interface PaceEvaluation {
  shouldAlert: boolean;
  severity: "gentle" | "urgent" | "overdue" | "none";
  daysRemaining: number;
  pagesRemaining: number;
  suggestedPagesPerDay: number;
  headline: string;
  message: string;
}

export function evaluateReadingPace(params: {
  currentPage: number;
  totalPages: number;
  startDateIso: string;
  deadlineDateIso: string;
  now?: Date;
}): PaceEvaluation {
  const {
    currentPage,
    totalPages,
    startDateIso,
    deadlineDateIso,
    now = new Date(),
  } = params;

  const progressPercent = calculateProgressPercent(currentPage, totalPages);
  const pagesRemaining = Math.max(0, totalPages - Math.max(0, currentPage));

  if (progressPercent >= 100 || pagesRemaining === 0) {
    return {
      shouldAlert: false,
      severity: "none",
      daysRemaining: 0,
      pagesRemaining: 0,
      suggestedPagesPerDay: 0,
      headline: "Leitura concluída!",
      message: "Você já finalizou o livro deste ciclo e está pronto(a) para o encontro.",
    };
  }

  const deadlineMs = new Date(deadlineDateIso).getTime();
  const startMs = new Date(startDateIso).getTime();
  const nowMs = now.getTime();

  if (Number.isNaN(deadlineMs)) {
    return {
      shouldAlert: false,
      severity: "none",
      daysRemaining: 0,
      pagesRemaining,
      suggestedPagesPerDay: pagesRemaining,
      headline: "",
      message: "",
    };
  }

  const msPerDay = 86_400_000;
  const rawDaysRemaining = Math.ceil((deadlineMs - nowMs) / msPerDay);
  const effectiveDays = Math.max(1, rawDaysRemaining);
  const suggestedPagesPerDay = Math.ceil(pagesRemaining / effectiveDays);

  // Case 1: Deadline already passed and book isn't finished
  if (rawDaysRemaining < 0) {
    return {
      shouldAlert: true,
      severity: "overdue",
      daysRemaining: rawDaysRemaining,
      pagesRemaining,
      suggestedPagesPerDay: pagesRemaining,
      headline: "O prazo de leitura chegou e ainda faltam algumas páginas",
      message: `Faltam ${pagesRemaining} páginas (${100 - progressPercent}% do livro). Você pode atualizar onde parou ou pedir mais uns dias ao grupo.`,
    };
  }

  // Case 2: Prompt explicit rule — 7 days or less and below 30%
  if (rawDaysRemaining <= 7 && progressPercent < 30) {
    const dayText =
      rawDaysRemaining === 0
        ? "O encontro é hoje"
        : rawDaysRemaining === 1
          ? "Falta 1 dia para o prazo"
          : `Faltam ${rawDaysRemaining} dias para o prazo`;
    return {
      shouldAlert: true,
      severity: "urgent",
      daysRemaining: rawDaysRemaining,
      pagesRemaining,
      suggestedPagesPerDay,
      headline: `${dayText} e você está em ${progressPercent}% do livro`,
      message: `Para concluir até lá, o ritmo sugerido é de cerca de ${suggestedPagesPerDay} páginas por dia. Se a semana estiver corrida, peça mais tempo ao clube sem estresse!`,
    };
  }

  // Case 3: Meaningful lag relative to elapsed cycle time when <= 10 days remain
  const totalDurationMs = Math.max(msPerDay, deadlineMs - (Number.isNaN(startMs) ? nowMs - 14 * msPerDay : startMs));
  const elapsedRatio = Math.min(1, Math.max(0, (nowMs - startMs) / totalDurationMs));
  const expectedPercent = Math.round(elapsedRatio * 100);

  if (rawDaysRemaining <= 10 && expectedPercent - progressPercent >= 30 && progressPercent < 75) {
    return {
      shouldAlert: true,
      severity: "gentle",
      daysRemaining: rawDaysRemaining,
      pagesRemaining,
      suggestedPagesPerDay,
      headline: `Lembrete amigável: faltam ${rawDaysRemaining} dias para o encontro`,
      message: `Com cerca de ${suggestedPagesPerDay} páginas por dia você alcança o final com tranquilidade. Já leu mais hoje? Atualize sua página em 1 toque.`,
    };
  }

  return {
    shouldAlert: false,
    severity: "none",
    daysRemaining: rawDaysRemaining,
    pagesRemaining,
    suggestedPagesPerDay,
    headline: "Ritmo em dia",
    message: `Cerca de ${suggestedPagesPerDay} páginas/dia até o encontro.`,
  };
}
