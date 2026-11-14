import type { Point2D, RectangleShape } from '../domain/types';

export type RectangleVertices = readonly [Point2D, Point2D, Point2D, Point2D];

export function getLocalVertices(shape: RectangleShape): RectangleVertices {
   const x = shape.width / 2;
   const y = shape.height / 2;

   return [
      { x: -x, y: -y },
      { x, y: -y },
      { x, y },
      { x: -x, y },
   ];
}
