import type { Element2D, Point2D } from '../domain/types';
import { createPoseMatrix, normalizeAngle, transformPoint } from './matrix2d';
import { getLocalVertices } from './shapes';

export function getRotationControl(element: Element2D, scale: number) {
   const matrix = createPoseMatrix(element.pose);
   const vertices = getLocalVertices(element.shape);
   const intersections: number[] = [];

   // Находим верхнюю точку контура на местной оси X = 0.
   for (let index = 0; index < vertices.length; index++) {
      const start = vertices[index]!;
      const end = vertices[(index + 1) % vertices.length]!;

      if (start.x === 0) {
         intersections.push(start.y);
      }

      if (
         ((start.x <= 0 && end.x >= 0) || (start.x >= 0 && end.x <= 0)) &&
         start.x !== end.x
      ) {
         const ratio = -start.x / (end.x - start.x);
         intersections.push(start.y + ratio * (end.y - start.y));
      }
   }

   const top = Math.min(...intersections);

   // Отступ маркера остаётся равным 24 пикселям при любом масштабе.
   return {
      anchor: transformPoint(matrix, { x: 0, y: top }),
      handle: transformPoint(matrix, { x: 0, y: top - 24 / scale }),
   };
}

export function angleFromPointer(
   element: Element2D,
   start: Point2D,
   point: Point2D,
): number {
   const center = element.pose.center;
   const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
   const currentAngle = Math.atan2(point.y - center.y, point.x - center.x);

   return normalizeAngle(
      element.pose.angleDeg + ((currentAngle - startAngle) * 180) / Math.PI,
   );
}
