import { useMemo } from 'react';
import { Circle, Group } from 'react-konva';
import type { Board2D, Point2D } from '../domain/types';

const GRID_STEP_MM = 10;

const MAX_GRID_POINTS = 12000;

type Props = { board: Board2D; scale: number };

function createGridPoints(board: Board2D): Point2D[] {
   const points: Point2D[] = [];
   let step = GRID_STEP_MM;

   // На большой панели прореживаем изображение сетки, не меняя геометрию.
   while (
      Math.ceil(board.width / step) * Math.ceil(board.height / step) >
      MAX_GRID_POINTS
   ) {
      step *= 10;
   }

   for (let x = step; x < board.width; x += step) {
      for (let y = step; y < board.height; y += step) {
         points.push({ x, y });
      }
   }

   return points;
}

export function Grid({ board, scale }: Props) {
   const points = useMemo(() => createGridPoints(board), [board.width, board.height]);

   return (
      <Group listening={false}>
         {points.map((point) => (
            <Circle
               key={`${point.x}:${point.y}`}
               x={point.x}
               y={point.y}
               radius={0.6 / scale}
               fill="#ddd"
            />
         ))}
      </Group>
   );
}
