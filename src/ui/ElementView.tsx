import { Circle, Group, Line } from 'react-konva';
import type { Element2D } from '../domain/types';
import { getWorldVertices } from '../geometry/shapes';
import { getRotationControl } from '../geometry/rotation';

type Props = { element: Element2D; selected: boolean; scale: number };

export function ElementView({ element, selected, scale }: Props) {
   // Рисуем рассчитанный контур; название остаётся в списке и свойствах.
   const vertices = getWorldVertices(element);
   // Круглый маркер вынесен за контур, чтобы не путать поворот с переносом.
   const rotation = getRotationControl(element, scale);

   return (
      <Group listening={false}>
         <Line
            points={vertices.flatMap((point) => [point.x, point.y])}
            closed
            stroke={selected ? '#222' : '#888'}
            strokeWidth={selected ? 2 : 1}
            strokeScaleEnabled={false}
         />
         {selected &&
            vertices.map((point, index) => (
               <Circle
                  key={index}
                  x={point.x}
                  y={point.y}
                  radius={3 / scale}
                  fill="#fff"
                  stroke="#222"
                  strokeWidth={1}
                  strokeScaleEnabled={false}
               />
            ))}
         {selected && (
            <>
               <Line
                  points={[
                     rotation.anchor.x,
                     rotation.anchor.y,
                     rotation.handle.x,
                     rotation.handle.y,
                  ]}
                  stroke="#666"
                  strokeWidth={1}
                  strokeScaleEnabled={false}
               />
               <Circle
                  x={rotation.handle.x}
                  y={rotation.handle.y}
                  radius={5 / scale}
                  fill="#eee"
                  stroke="#222"
                  strokeWidth={1}
                  strokeScaleEnabled={false}
               />
            </>
         )}
      </Group>
   );
}
