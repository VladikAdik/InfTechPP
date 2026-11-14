import type { Element2D, Point2D } from '../domain/types';
import { getWorldVertices } from './shapes';

export function distanceToSegment(point: Point2D, start: Point2D, end: Point2D): number {
   const dx = end.x - start.x;
   const dy = end.y - start.y;
   const lengthSquared = dx * dx + dy * dy;

   if (lengthSquared === 0) {
      return Math.hypot(point.x - start.x, point.y - start.y);
   }

   // Проекция ограничивается концами отрезка, а не бесконечной прямой.
   const projection =
      ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared;
   const t = Math.min(1, Math.max(0, projection));
   const closestX = start.x + t * dx;
   const closestY = start.y + t * dy;

   return Math.hypot(point.x - closestX, point.y - closestY);
}

/** Допуск задан в мм. Перебор обратный порядку отрисовки. */
export function pickElement(
   elements: readonly Element2D[],
   point: Point2D,
   toleranceMm: number,
): number | null {
   for (let index = elements.length - 1; index >= 0; index--) {
      const element = elements[index];

      if (!element) {
         continue;
      }

      const vertices = getWorldVertices(element);

      if (
         vertices.some((start, index) => {
            const end = vertices[(index + 1) % vertices.length]!;

            return distanceToSegment(point, start, end) <= toleranceMm;
         })
      ) {
         return element.id;
      }
   }

   return null;
}
