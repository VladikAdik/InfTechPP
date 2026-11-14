import type { Board2D, Element2D, Point2D } from '../domain/types';
import { getBounds, getWorldVertices } from './shapes';

// Допуск вычислений при касании границы, не зазор между деталями.
export const EPS_MM = 1e-7;

export function isInsideBoard(element: Element2D, board: Board2D): boolean {
   return getWorldVertices(element).every(
      ({ x, y }) =>
         Number.isFinite(x) &&
         Number.isFinite(y) &&
         x >= -EPS_MM &&
         y >= -EPS_MM &&
         x <= board.width + EPS_MM &&
         y <= board.height + EPS_MM,
   );
}

// Для несимметричной детали расстояния от центра до краёв могут различаться.
export function clampCenter(
   element: Element2D,
   center: Point2D,
   board: Board2D,
): Point2D | null {
   if (![center.x, center.y].every(Number.isFinite)) {
      return null;
   }

   const offsets = getWorldVertices({
      ...element,
      pose: { ...element.pose, center: { x: 0, y: 0 } },
   });
   const bounds = getBounds(offsets);

   if (bounds.width > board.width + EPS_MM || bounds.height > board.height + EPS_MM) {
      return null;
   }

   const lowerX = -bounds.minX;
   const upperX = board.width - bounds.maxX;
   const lowerY = -bounds.minY;
   const upperY = board.height - bounds.maxY;

   return {
      x:
         lowerX > upperX
            ? (lowerX + upperX) / 2
            : Math.min(Math.max(center.x, lowerX), upperX),
      y:
         lowerY > upperY
            ? (lowerY + upperY) / 2
            : Math.min(Math.max(center.y, lowerY), upperY),
   };
}
