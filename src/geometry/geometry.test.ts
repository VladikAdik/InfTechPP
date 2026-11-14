import { describe, expect, it } from 'vitest';
import type { Element2D } from '../domain/types';
import { getWorldVertices } from './shapes';
import {
   createPoseMatrix,
   normalizeAngle,
   transformPoint,
   worldToLocal,
} from './matrix2d';
import { distanceToSegment, pickElement } from './hitTest';
import { isInsideBoard } from './bounds';
import { screenToWorld, worldToScreen } from './viewport';

const rectangle: Element2D = {
   id: 1,
   name: 'Тест',
   shape: { kind: 'rectangle', width: 100, height: 60 },
   pose: { center: { x: 200, y: 150 }, angleDeg: 90 },
};

describe('Геометрия размещения', () => {
   it('сначала поворачивает, затем переносит относительно центра', () => {
      const expected = [
         { x: 230, y: 100 },
         { x: 230, y: 200 },
         { x: 170, y: 200 },
         { x: 170, y: 100 },
      ];
      getWorldVertices(rectangle).forEach((point, index) => {
         expect(point.x).toBeCloseTo(expected[index]!.x);
         expect(point.y).toBeCloseTo(expected[index]!.y);
      });
   });

   it('возвращает точку обратно в локальную систему при произвольном угле', () => {
      const pose = { center: { x: 123.456, y: 234.567 }, angleDeg: 37 };
      const local = { x: -41.2, y: 17.9 };
      const restored = worldToLocal(transformPoint(createPoseMatrix(pose), local), pose);
      expect(restored.x).toBeCloseTo(local.x, 9);
      expect(restored.y).toBeCloseTo(local.y, 9);
   });

   it('проверяет вершины, а не только центр', () => {
      expect(
         isInsideBoard(
            { ...rectangle, pose: { center: { x: 20, y: 150 }, angleDeg: 90 } },
            { width: 800, height: 600 },
         ),
      ).toBe(false);
      expect(
         isInsideBoard(
            { ...rectangle, pose: { center: { x: 30, y: 150 }, angleDeg: 90 } },
            { width: 800, height: 600 },
         ),
      ).toBe(true);
   });

   it('различает собственные размеры и масштаб изображения', () => {
      const viewport = { scale: 2, offset: { x: 40, y: 30 } };
      expect(worldToScreen({ x: 200, y: 150 }, viewport)).toEqual({
         x: 440,
         y: 330,
      });
      expect(screenToWorld({ x: 440, y: 330 }, viewport)).toEqual({
         x: 200,
         y: 150,
      });
   });

   it('нормализует положительный и отрицательный угол', () => {
      expect(normalizeAngle(-90)).toBe(270);
      expect(normalizeAngle(450)).toBe(90);
   });
});

describe('Выбор по контуру', () => {
   const horizontal = { ...rectangle, pose: { ...rectangle.pose, angleDeg: 0 } };

   it('выбирает в пределах допуска, но не по внутренней площади', () => {
      expect(pickElement([horizontal], { x: 255, y: 150 }, 6)).toBe(1);
      expect(pickElement([horizontal], { x: 257, y: 150 }, 6)).toBeNull();
      expect(pickElement([horizontal], { x: 200, y: 150 }, 6)).toBeNull();
   });

   it('при совпадении выбирает последний по отрисовке элемент', () => {
      expect(
         pickElement([horizontal, { ...horizontal, id: 2 }], { x: 250, y: 150 }, 6),
      ).toBe(2);
   });

   it('учитывает конец отрезка и вырожденный отрезок', () => {
      expect(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
      expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5);
   });
});
