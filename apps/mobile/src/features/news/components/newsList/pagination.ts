export interface PaginationMetrics {
  navButtonSize: number;
  pageButtonSize: number;
  gap: number;
  paddingHorizontal: number;
  fontSize: number;
  iconSize: number;
  ellipsisSize: number;
  navHitSlop: { top: number; bottom: number; left: number; right: number };
  pageHitSlop: { top: number; bottom: number; left: number; right: number };
}

const MIN_TOUCH_TARGET = 48;

function makeHitSlop(size: number) {
  const pad = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - size) / 2));
  return { top: pad, bottom: pad, left: pad, right: pad };
}

export function getPaginationMetrics(windowWidth: number): PaginationMetrics {
  const isCompact = windowWidth < 380;
  const isWide = windowWidth >= 600;

  const navButtonSize = isCompact ? 36 : isWide ? 44 : 40;
  const pageButtonSize = isCompact ? 32 : isWide ? 40 : 36;
  const gap = isCompact ? 4 : isWide ? 8 : 6;
  const paddingHorizontal = isCompact ? 8 : isWide ? 24 : 12;
  const fontSize = isCompact ? 13 : isWide ? 15 : 14;
  const iconSize = isCompact ? 16 : isWide ? 20 : 18;
  const ellipsisSize = isCompact ? 14 : 16;

  return {
    navButtonSize,
    pageButtonSize,
    gap,
    paddingHorizontal,
    fontSize,
    iconSize,
    ellipsisSize,
    navHitSlop: makeHitSlop(navButtonSize),
    pageHitSlop: makeHitSlop(pageButtonSize),
  };
}

export function getMaxPageButtons(
  metrics: PaginationMetrics,
  windowWidth: number,
  totalPages: number,
): number {
  const maxDigits = Math.max(2, String(Math.max(1, totalPages)).length);
  const estimatedPageBtnW = Math.max(
    metrics.pageButtonSize,
    maxDigits * (metrics.fontSize * 0.65) + 12,
  );
  const ellipsisW = metrics.ellipsisSize + 4;
  const fixedOverhead =
    metrics.navButtonSize * 2 + metrics.pageButtonSize + estimatedPageBtnW + ellipsisW * 2;
  const availableWidth = Math.max(0, windowWidth - metrics.paddingHorizontal * 2);
  const rawMax = Math.floor(
    (availableWidth - fixedOverhead - metrics.gap * 5) / (estimatedPageBtnW + metrics.gap),
  );

  if (rawMax >= 7) return 7;
  if (rawMax >= 5) return 5;
  if (rawMax >= 3) return 3;
  return 1;
}