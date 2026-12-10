import { describe, expect, it } from 'vitest';
import { getBounds, getWorldVertices } from '../geometry/shapes';
import { createEmptyDocument } from './defaults';
import { arrangeInRows } from './arrangement';
import type { LayoutDocument } from './types';

describe('Автоматическая расстановка по рядам', () => {
   it('учитывает поворот и смещённые габариты, сохраняет порядок и формы', () => {
      const layout: LayoutDocument = {
         ...createEmptyDocument({ width: 135, height: 130 }),
         elements: [
            {
               id: 1,
               name: 'Прямоугольник',
               shape: { kind: 'rectangle', width: 60, height: 20 },
               pose: { center: { x: 60, y: 60 }, angleDeg: 90 },
            },
            {
               id: 2,
               name: 'Треугольник',
               shape: {
                  kind: 'polygon',
                  vertices: [
                     { x: -30, y: -10 },
                     { x: 30, y: -10 },
                     { x: -30, y: 10 },
                  ],
               },
               pose: { center: { x: 60, y: 60 }, angleDeg: 45 },
            },
            {
               id: 3,
               name: 'Третья деталь',
               shape: { kind: 'rectangle', width: 60, height: 20 },
               pose: { center: { x: 60, y: 60 }, angleDeg: 0 },
            },
         ],
      };
      const result = arrangeInRows(layout, 7.5);

      if (!result.ok) {
         throw new Error(result.error);
      }

      const elements = result.value.elements;
      const [first, second, third] = elements.map((element) =>
         getBounds(getWorldVertices(element)),
      );

      expect(first?.minX).toBeCloseTo(0);
      expect(first?.minY).toBeCloseTo(0);
      expect(second?.minX).toBeCloseTo(27.5);
      expect(second?.minY).toBeCloseTo(0);
      expect(third?.minX).toBeCloseTo(0);
      expect(third?.minY).toBeCloseTo(67.5);
      expect(
         elements.map(({ id, name, shape, pose }) => [id, name, shape, pose.angleDeg]),
      ).toEqual(
         layout.elements.map(({ id, name, shape, pose }) => [
            id,
            name,
            shape,
            pose.angleDeg,
         ]),
      );
      expect(layout.elements.map((element) => element.pose.center)).toEqual(
         Array(3).fill({ x: 60, y: 60 }),
      );
   });

   it('оставляет заданный зазор в узкой панели с деталями разной высоты', () => {
      const layout: LayoutDocument = {
         ...createEmptyDocument({ width: 130, height: 250 }),
         elements: [60, 100, 70].map((height, index) => ({
            id: index + 1,
            name: `Деталь ${index + 1}`,
            shape: { kind: 'rectangle', width: 100, height },
            pose: { center: { x: 65, y: 125 }, angleDeg: 0 },
         })),
      };
      const result = arrangeInRows(layout, 10);

      if (!result.ok) {
         throw new Error(result.error);
      }

      const bounds = result.value.elements.map((element) =>
         getBounds(getWorldVertices(element)),
      );
      expect(bounds.map(({ minX }) => minX)).toEqual([0, 0, 0]);
      expect(bounds.map(({ minY }) => minY)).toEqual([0, 70, 180]);
      expect(bounds[2]?.maxY).toBe(250);
   });

   it('размещает дробные размеры вплотную к краю при нулевом зазоре', () => {
      const layout: LayoutDocument = {
         ...createEmptyDocument({ width: 0.3, height: 1 }),
         elements: [1, 2, 3].map((id) => ({
            id,
            name: `Деталь ${id}`,
            shape: { kind: 'rectangle', width: 0.1, height: 1 },
            pose: { center: { x: 0.15, y: 0.5 }, angleDeg: 0 },
         })),
      };
      const result = arrangeInRows(layout, 0);

      if (!result.ok) {
         throw new Error(result.error);
      }

      const rightmost = result.value.elements[2]!;
      expect(getBounds(getWorldVertices(rightmost)).maxX).toBeCloseTo(0.3);
   });

   it.each([-1, Infinity, NaN])('отклоняет недопустимый зазор %s', (gap) => {
      expect(arrangeInRows(createEmptyDocument(), gap).ok).toBe(false);
   });
});
