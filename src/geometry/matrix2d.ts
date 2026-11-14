import type { Point2D, Pose2D } from '../domain/types';

/** Матрица 3 × 3, по строкам. Точки трактуются как векторы-столбцы. */
export type Matrix2D = readonly [
   number,
   number,
   number,
   number,
   number,
   number,
   number,
   number,
   number,
];

export function normalizeAngle(angleDeg: number): number {
   return ((angleDeg % 360) + 360) % 360;
}

/** T × R: сначала поворот относительно центра, затем перенос. */
export function createPoseMatrix(pose: Pose2D): Matrix2D {
   const radians = (normalizeAngle(pose.angleDeg) * Math.PI) / 180;
   const cosine = Math.cos(radians);
   const sine = Math.sin(radians);

   // prettier-ignore
   return [
      cosine, -sine, pose.center.x,
      sine, cosine, pose.center.y,
      0, 0, 1,
   ];
}

export function transformPoint(matrix: Matrix2D, point: Point2D): Point2D {
   return {
      x: matrix[0] * point.x + matrix[1] * point.y + matrix[2],
      y: matrix[3] * point.x + matrix[4] * point.y + matrix[5],
   };
}

export function worldToLocal(point: Point2D, pose: Pose2D): Point2D {
   // Обратный порядок: убираем перенос, затем поворачиваем на противоположный угол.
   const matrix = createPoseMatrix(pose);
   const dx = point.x - pose.center.x;
   const dy = point.y - pose.center.y;

   return {
      x: matrix[0] * dx + matrix[3] * dy,
      y: matrix[1] * dx + matrix[4] * dy,
   };
}
