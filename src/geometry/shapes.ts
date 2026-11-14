import type { Element2D, Point2D, Shape2D } from '../domain/types';
import { createPoseMatrix, transformPoint } from './matrix2d';
import { getLocalVertices as getRectangleVertices } from './rectangle';

export type Bounds2D = Readonly<{
   minX: number;
   minY: number;
   maxX: number;
   maxY: number;
   width: number;
   height: number;
}>;

export function getBounds(vertices: readonly Point2D[]): Bounds2D {
   const minX = Math.min(...vertices.map((point) => point.x));
   const minY = Math.min(...vertices.map((point) => point.y));
   const maxX = Math.max(...vertices.map((point) => point.x));
   const maxY = Math.max(...vertices.map((point) => point.y));

   return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

// Остальные расчёты работают с контуром, а не с конкретным видом детали.
export function getLocalVertices(shape: Shape2D): readonly Point2D[] {
   return shape.kind === 'rectangle' ? getRectangleVertices(shape) : shape.vertices;
}

export function getWorldVertices(element: Element2D): readonly Point2D[] {
   const matrix = createPoseMatrix(element.pose);

   return getLocalVertices(element.shape).map((point) => transformPoint(matrix, point));
}

export function getShapeSize(shape: Shape2D) {
   if (shape.kind === 'rectangle') {
      return { width: shape.width, height: shape.height };
   }

   const { width, height } = getBounds(shape.vertices);

   return { width, height };
}

export function resizeShape(shape: Shape2D, width: number, height: number): Shape2D {
   if (shape.kind === 'rectangle') {
      return { ...shape, width, height };
   }

   const current = getShapeSize(shape);

   // Масштабируем местные вершины, сохраняя центр, порядок и выпуклость.
   return {
      kind: 'polygon',
      vertices: shape.vertices.map((point) => ({
         x: point.x * (width / current.width),
         y: point.y * (height / current.height),
      })),
   };
}

export function sameShape(first: Shape2D, second: Shape2D): boolean {
   if (first.kind === 'rectangle' && second.kind === 'rectangle') {
      return first.width === second.width && first.height === second.height;
   }

   if (first.kind === 'polygon' && second.kind === 'polygon') {
      return (
         first.vertices.length === second.vertices.length &&
         first.vertices.every(
            (point, index) =>
               point.x === second.vertices[index]?.x &&
               point.y === second.vertices[index]?.y,
         )
      );
   }

   return false;
}
