import type { Point2D } from '../domain/types';
import { getBounds } from './shapes';

export const MAX_POLYGON_VERTICES = 64;

const CROSS_EPS = 1e-10;

export function isStrictlyConvex(vertices: readonly Point2D[]): boolean {
   if (
      vertices.length < 3 ||
      vertices.length > MAX_POLYGON_VERTICES ||
      vertices.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))
   ) {
      return false;
   }

   const bounds = getBounds(vertices);
   const scale = Math.max(bounds.width, bounds.height);

   if (!Number.isFinite(scale) || scale <= 0) {
      return false;
   }

   // Нормализация делает проверку устойчивой для разных размеров в мм.
   const points = vertices.map((point) => ({
      x: (point.x - bounds.minX) / scale,
      y: (point.y - bounds.minY) / scale,
   }));
   let orientation = 0;

   for (let index = 0; index < points.length; index++) {
      const start = points[index]!;
      const end = points[(index + 1) % points.length]!;

      for (let other = 0; other < points.length; other++) {
         if (other === index || other === (index + 1) % points.length) {
            continue;
         }

         const point = points[other]!;
         const cross =
            (end.x - start.x) * (point.y - start.y) -
            (end.y - start.y) * (point.x - start.x);

         if (Math.abs(cross) <= CROSS_EPS) {
            return false;
         }

         if (orientation === 0) {
            orientation = Math.sign(cross);
         }

         // Все остальные вершины должны лежать строго с одной стороны ребра.
         // В отличие от проверки соседних углов, это исключает и звёзды.
         if (Math.sign(cross) !== orientation) {
            return false;
         }
      }
   }

   return true;
}

export function centerVertices(vertices: readonly Point2D[]): readonly Point2D[] {
   const bounds = getBounds(vertices);
   const centerX = bounds.minX + bounds.width / 2;
   const centerY = bounds.minY + bounds.height / 2;

   return vertices.map((point) => ({ x: point.x - centerX, y: point.y - centerY }));
}

export function createPolygonTemplate(count: number): readonly Point2D[] {
   if (!Number.isInteger(count) || count < 3 || count > MAX_POLYGON_VERTICES) {
      return [];
   }

   const points = Array.from({ length: count }, (_, index) => {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;

      return { x: Math.cos(angle), y: Math.sin(angle) };
   });
   const bounds = getBounds(points);

   return points.map((point) => ({
      x: ((point.x - bounds.minX) / bounds.width) * 100 - 50,
      y: ((point.y - bounds.minY) / bounds.height) * 80 - 40,
   }));
}
