export type FlashcardRating = "again" | "hard" | "good" | "easy";

export interface FlashcardReviewRecord {
  dueAt: string;
  intervalDays: number;
  repetitions: number;
  lastRating: FlashcardRating;
  reviewedAt: string;
}

export type FlashcardReviewMap = Record<string, FlashcardReviewRecord>;

export function flashcardReviewKey(materialId: string, cardIndex: number): string {
  return materialId + ":" + cardIndex;
}

export function scheduleFlashcardReview(
  previous: FlashcardReviewRecord | undefined,
  rating: FlashcardRating,
  now: Date = new Date(),
): FlashcardReviewRecord {
  const priorInterval = previous?.intervalDays ?? 1;
  const intervalDays = rating === "again"
    ? 1
    : rating === "hard"
      ? Math.max(2, Math.round(priorInterval * 1.2))
      : rating === "good"
        ? Math.max(3, Math.round(priorInterval * 2))
        : Math.max(5, Math.round(priorInterval * 2.5));
  const reviewedAt = now.toISOString();
  return {
    dueAt: new Date(now.getTime() + intervalDays * 86_400_000).toISOString(),
    intervalDays,
    repetitions: rating === "again" ? 0 : (previous?.repetitions ?? 0) + 1,
    lastRating: rating,
    reviewedAt,
  };
}

export function getDueFlashcardIndexes(
  materialId: string,
  cardCount: number,
  reviews: FlashcardReviewMap,
  now: Date = new Date(),
): number[] {
  const nowTime = now.getTime();
  return Array.from({ length: cardCount }, (_, index) => index).filter(index => {
    const record = reviews[flashcardReviewKey(materialId, index)];
    return !record || !Number.isFinite(Date.parse(record.dueAt)) || Date.parse(record.dueAt) <= nowTime;
  });
}
