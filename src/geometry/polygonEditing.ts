import type { Point2D, Result } from '../domain/types';
import { getBounds } from './shapes';
import { isStrictlyConvex, MAX_POLYGON_VERTICES } from './polygon';

export function movePolygonVertex(
   vertices: readonly Point2D[],
   index: number,
   point: Point2D,
): Result<readonly Point2D[]> {
   if (!vertices[index]) {
      return { ok: false, error: 'Вершина не найдена' };
   }

   const candidate = vertices.map((vertex, current) =>
      current === index ? point : vertex,
   );

   if (!isStrictlyConvex(candidate)) {
      return { ok: false, error: 'Такое положение нарушает выпуклость контура' };
   }

   return { ok: true, value: candidate };
}

export function insertPolygonVertex(
   vertices: readonly Point2D[],
   after: number,
): Result<readonly Point2D[]> {
   if (vertices.length >= MAX_POLYGON_VERTICES) {
      return { ok: false, error: `Допустимо не более ${MAX_POLYGON_VERTICES} вершин` };
   }

   const start = vertices[after];
   const end = vertices[(after + 1) % vertices.length];

   if (!start || !end) {
      return { ok: false, error: 'Выберите вершину' };
   }

   const edgeX = end.x - start.x;
   const edgeY = end.y - start.y;
   const length = Math.hypot(edgeX, edgeY);
   const bounds = getBounds(vertices);

   // Новую точку слегка выносим наружу: середина ребра дала бы угол 180°.
   for (const sign of [1, -1]) {
      for (let attempt = 0; attempt < 14; attempt++) {
         const offset = (Math.max(bounds.width, bounds.height) * 0.08) / 2 ** attempt;
         const point = {
            x: (start.x + end.x) / 2 + ((sign * edgeY) / length) * offset,
            y: (start.y + end.y) / 2 - ((sign * edgeX) / length) * offset,
         };
         const candidate = [
            ...vertices.slice(0, after + 1),
            point,
            ...vertices.slice(after + 1),
         ];

         if (isStrictlyConvex(candidate)) {
            return { ok: true, value: candidate };
         }
      }
   }

   return { ok: false, error: 'У этого ребра не удалось добавить выпуклую вершину' };
}
