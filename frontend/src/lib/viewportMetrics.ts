import type { CSSProperties } from "react";
import type { DataValueType } from "../engine/types";

export interface DensityTileMetrics {
  tilePx: number;
  fontPx: number;
  tileGapPx: number;
  segmentGapPx: number;
}

/**
 * Computes responsive content-density tile dimensions so zooming out packs more tiles
 * into the full-width horizontal viewport instead of shrinking the stage card.
 */
export function getDensityTileMetrics(n: number, zoom = 1): DensityTileMetrics {
  const baseTilePx = n > 14 ? 42 : n > 10 ? 48 : 54;
  const tilePx = Math.max(20, Math.min(82, Math.round(baseTilePx * zoom)));
  const fontPx = Math.max(8.5, Math.min(18, Number(((n > 14 ? 11 : 13) * zoom).toFixed(1))));
  const tileGapPx = Math.max(2, Math.round((n > 14 ? 5 : 7) * zoom));
  const segmentGapPx = Math.max(4, Math.round((n > 14 ? 10 : 14) * zoom));
  return { tilePx, fontPx, tileGapPx, segmentGapPx };
}

export interface DensityBarMetrics {
  slotPx: number;
  labelFontPx: number;
  verticalLabels: boolean;
  trackStyle: CSSProperties;
}

/**
 * Computes responsive bar-slot widths and label orientation so zooming out fits more bars
 * cleanly while every bar value label stays centered directly underneath its bar.
 */
export function getDensityBarMetrics(
  n: number,
  zoom = 1,
  options?: { baseLarge?: number; baseSmall?: number; dataType?: DataValueType }
): DensityBarMetrics {
  const baseSlotPx = n > 24 ? (options?.baseLarge ?? 26) : (options?.baseSmall ?? 22);
  const slotPx = Math.max(9, Math.round(baseSlotPx * zoom));
  const totalPx = Math.max(1, n) * slotPx;

  const trackStyle: CSSProperties =
    zoom > 1
      ? { width: `${Math.max(Math.round(100 * zoom), 100)}%`, minWidth: `${totalPx}px` }
      : { width: "100%", minWidth: `${totalPx}px` };

  const verticalLabels =
    options?.dataType === "string" ? n > 12 || slotPx < 36 : slotPx < 15;

  const labelFontPx =
    slotPx >= 22
      ? Math.min(12, Math.max(9.5, Math.round(10 * Math.min(1.2, zoom))))
      : slotPx >= 15
      ? 8.5
      : 8;

  return { slotPx, labelFontPx, verticalLabels, trackStyle };
}
