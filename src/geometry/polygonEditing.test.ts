import { describe, expect, it } from 'vitest';
import { createPolygonTemplate, isStrictlyConvex } from './polygon';
import { insertPolygonVertex, movePolygonVertex } from './polygonEditing';

describe('Наглядное изменение контура', () => {
   it.each([3, 4, 5, 8])('добавляет выпуклую вершину к шаблону %i', (count) => {
      for (const source of [
         createPolygonTemplate(count),
         [...createPolygonTemplate(count)].reverse(),
      ]) {
         const before = structuredClone(source);
         const result = insertPolygonVertex(source, 0);
         expect(result.ok).toBe(true);

         if (!result.ok) {
            throw new Error(result.error);
         }

         expect(result.value.length).toBe(count + 1);
         expect(isStrictlyConvex(result.value)).toBe(true);
         expect(source).toEqual(before);
      }
   });

   it('не превышает ограничение числа вершин', () => {
      expect(insertPolygonVertex(createPolygonTemplate(64), 0).ok).toBe(false);
   });

   it('отклоняет перемещение, делающее контур вогнутым', () => {
      const points = createPolygonTemplate(5);
      expect(movePolygonVertex(points, 0, { x: 0, y: 30 }).ok).toBe(false);
      expect(isStrictlyConvex(points)).toBe(true);
      const moved = movePolygonVertex(points, 0, {
         x: points[0]!.x,
         y: points[0]!.y - 10,
      });
      expect(moved.ok && isStrictlyConvex(moved.value)).toBe(true);
   });
});
