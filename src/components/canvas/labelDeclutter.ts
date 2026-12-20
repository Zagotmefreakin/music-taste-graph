/**
 * Greedy label decluttering for the zoomed-out universe.
 * Items are screen-space label boxes. Forced items (selected / hovered) are always kept;
 * the rest are kept in priority order when they neither overlap a kept box nor leave the viewport.
 */
export interface LabelBox {
  id: string;
  /** Horizontal centre and top edge in screen pixels. */
  cx: number;
  top: number;
  width: number;
  height: number;
  priority: number;
  force?: boolean;
}

export function pickVisibleLabels(
  boxes: LabelBox[],
  viewportWidth: number,
  viewportHeight: number,
  gap = 4
): Set<string> {
  const ordered = [...boxes].sort(
    (a, b) => Number(Boolean(b.force)) - Number(Boolean(a.force)) || b.priority - a.priority
  );
  const kept: LabelBox[] = [];
  const visible = new Set<string>();
  for (const box of ordered) {
    const left = box.cx - box.width / 2;
    const right = box.cx + box.width / 2;
    const bottom = box.top + box.height;
    const inside = left >= 0 && right <= viewportWidth && box.top >= 0 && bottom <= viewportHeight;
    const overlaps = kept.some((k) => {
      const kl = k.cx - k.width / 2;
      return !(
        right + gap <= kl ||
        left - gap >= kl + k.width ||
        bottom + gap <= k.top ||
        box.top - gap >= k.top + k.height
      );
    });
    if (box.force || (inside && !overlaps)) {
      kept.push(box);
      visible.add(box.id);
    }
  }
  return visible;
}
