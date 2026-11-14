import { describe, expect, it } from 'vitest';
import { createEmptyDocument, createPolygon } from '../domain/defaults';
import { updateElement } from '../domain/operations';
import type { Element2D, Point2D } from '../domain/types';
import { clampCenter, isInsideBoard } from './bounds';
import { pickElement } from './hitTest';
import { centerVertices, createPolygonTemplate, isStrictlyConvex } from './polygon';
import { getBounds, getShapeSize, getWorldVertices } from './shapes';
import { createPoseMatrix, transformPoint } from './matrix2d';
import { getRotationControl } from './rotation';

const triangle: readonly Point2D[] = [
   { x: -50, y: -40 },
   { x: 50, y: -40 },
   { x: -50, y: 40 },
];

function polygon(vertices = triangle): Element2D {
   const result = createPolygon(1, { width: 800, height: 600 }, vertices, 'Контур');

   if (!result.ok) {
      throw new Error(result.error);
   }

   return result.value;
}

describe('Выпуклые многоугольники', () => {
   it('принимает оба направления обхода и центрирует местные габариты', () => {
      expect(isStrictlyConvex(triangle)).toBe(true);
      expect(isStrictlyConvex([...triangle].reverse())).toBe(true);
      const shifted = triangle.map((point) => ({ x: point.x + 123, y: point.y - 456 }));
      expect(centerVertices(shifted)).toEqual(triangle);
      expect(polygon(shifted).pose.center).toEqual({ x: 400, y: 300 });
   });

   it.each(
      [
         [
            [0, 0],
            [100, 0],
            [50, 20],
            [100, 80],
            [0, 80],
         ],
         [
            [0, 0],
            [100, 80],
            [0, 80],
            [100, 0],
         ],
         [
            [0, 0],
            [50, 0],
            [100, 0],
         ],
         [
            [0, 0],
            [100, 0],
            [0, 80],
            [0, 0],
         ],
         [
            [0, 0],
            [100, 0],
         ],
      ].map((points) => ({ points })),
   )(
      'отклоняет вогнутые, пересечённые, вырожденные и повторяющиеся контуры %#',
      ({ points }) => {
         expect(isStrictlyConvex(points.map(([x, y]) => ({ x: x!, y: y! })))).toBe(false);
      },
   );

   it('отклоняет звезду, хотя соседние повороты имеют один знак', () => {
      const points = createPolygonTemplate(5);
      const star = [points[0]!, points[2]!, points[4]!, points[1]!, points[3]!];
      expect(isStrictlyConvex(star)).toBe(false);
   });

   it.each([3, 4, 5, 8, 64])('создаёт шаблон на %i вершин', (count) => {
      const element = polygon(createPolygonTemplate(count));
      expect(getShapeSize(element.shape).width).toBeCloseTo(100);
      expect(getShapeSize(element.shape).height).toBeCloseTo(80);
      expect(isInsideBoard(element, { width: 800, height: 600 })).toBe(true);
   });

   it('масштабирует вершины при изменении габаритов, сохраняя позу', () => {
      const original = polygon();
      const document = { ...createEmptyDocument(), elements: [original] };
      const result = updateElement(document, 1, { width: 150, height: 120 });

      if (!result.ok) {
         throw new Error(result.error);
      }

      const resized = result.value.elements[0]!;
      expect(resized.shape).toEqual({
         kind: 'polygon',
         vertices: [
            { x: -75, y: -60 },
            { x: 75, y: -60 },
            { x: -75, y: 60 },
         ],
      });
      expect(resized.pose).toEqual(original.pose);
      expect(original.shape).toEqual({ kind: 'polygon', vertices: triangle });
      expect(updateElement(document, 1, { width: 0 }).ok).toBe(false);
   });

   it('не создаёт новую версию документа при повторном вводе размера', () => {
      const document = { ...createEmptyDocument(), elements: [polygon()] };
      const result = updateElement(document, 1, { width: 100 });
      expect(result.ok && result.value === document).toBe(true);
   });

   it('выбирает замыкающую сторону многоугольника с любым числом вершин', () => {
      const element = polygon(createPolygonTemplate(7));
      const vertices = getWorldVertices(element);
      const first = vertices[0]!,
         last = vertices[vertices.length - 1]!;
      expect(
         pickElement(
            [element],
            { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 },
            0.01,
         ),
      ).toBe(1);
      expect(pickElement([element], element.pose.center, 0.01)).toBeNull();
   });

   it('ограничивает повёрнутую несимметричную фигуру по реальным крайним вершинам', () => {
      const original = polygon();
      const element = { ...original, pose: { ...original.pose, angleDeg: 45 } };

      for (const target of [
         { x: -1000, y: -1000 },
         { x: 2000, y: 2000 },
      ]) {
         const center = clampCenter(element, target, { width: 800, height: 600 });
         expect(center).not.toBeNull();
         const candidate = { ...element, pose: { ...element.pose, center: center! } };
         expect(isInsideBoard(candidate, { width: 800, height: 600 })).toBe(true);
         const bounds = getBounds(getWorldVertices(candidate));
         expect(target.x < 0 ? bounds.minX : bounds.maxX).toBeCloseTo(
            target.x < 0 ? 0 : 800,
         );
         expect(target.y < 0 ? bounds.minY : bounds.maxY).toBeCloseTo(
            target.y < 0 ? 0 : 600,
         );
      }
   });

   it('ставит маркер поворота на действительный контур, а не на пустой угол габаритов', () => {
      const element = polygon([
         { x: -50, y: 40 },
         { x: 0, y: -40 },
         { x: 50, y: 40 },
      ]);
      const control = getRotationControl(element, 2);
      const expected = transformPoint(createPoseMatrix(element.pose), { x: 0, y: -40 });
      expect(control.anchor).toEqual(expected);
      expect(control.handle.y).toBe(expected.y - 12);
   });
});
