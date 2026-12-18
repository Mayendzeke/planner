export const JANUARY_ACCESS_PROMOTION_END_UTC = "2027-01-31T22:00:00.000Z";
export const JANUARY_ACCESS_PROMOTION_END_LOCAL_LABEL = "31 January 2027";

export function isJanuaryAccessPromotionActive(now = Date.now()): boolean {
  return Number.isFinite(now) && now < Date.parse(JANUARY_ACCESS_PROMOTION_END_UTC);
}
