import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Point2D } from '../../domain/types';
import { getBounds } from '../../geometry/shapes';
import { insertPolygonVertex, movePolygonVertex } from '../../geometry/polygonEditing';
import { parseDecimal } from '../../editor/input';
import { PropertyField } from '../PropertyField';

type Props = {
   vertices: readonly Point2D[];
   onChange: (vertices: readonly Point2D[]) => void;
   onEditingChange: (editing: boolean) => void;
};

type Camera = { scale: number; x: number; y: number };

type Drag = {
   index: number;
   pointerId: number;
   original: readonly Point2D[];
   camera: Camera;
   offset: Point2D;
   startScreen: Point2D;
   hasMoved: boolean;
};

function cameraFor(vertices: readonly Point2D[]): Camera {
   const bounds = getBounds(vertices);
   const scale = Math.min(300 / bounds.width, 200 / bounds.height);

   return {
      scale,
      x: 180 - (bounds.minX + bounds.width / 2) * scale,
      y: 130 - (bounds.minY + bounds.height / 2) * scale,
   };
}

export function PolygonSketch({ vertices, onChange, onEditingChange }: Props) {
   const svgRef = useRef<SVGSVGElement>(null);
   const dragRef = useRef<Drag | null>(null);
   const [dragCamera, setDragCamera] = useState<Camera | null>(null);
   const [selectedIndex, setSelectedIndex] = useState(0);
   const [error, setError] = useState<string | null>(null);
   const selected = Math.min(selectedIndex, vertices.length - 1);
   const camera = dragCamera ?? cameraFor(vertices);

   function localPoint(
      event: ReactPointerEvent<SVGSVGElement>,
      view: Camera,
   ): Point2D | null {
      const matrix = svgRef.current?.getScreenCTM();

      if (!matrix) {
         return null;
      }

      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
         matrix.inverse(),
      );

      return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
   }

   function release() {
      const drag = dragRef.current;
      dragRef.current = null;
      setDragCamera(null);
      onEditingChange(false);

      if (drag && svgRef.current?.hasPointerCapture(drag.pointerId)) {
         svgRef.current.releasePointerCapture(drag.pointerId);
      }
   }

   function cancel() {
      const drag = dragRef.current;

      if (!drag) {
         return;
      }

      release();
      onChange(drag.original);
      setError(null);
   }

   useEffect(() => {
      window.addEventListener('blur', cancel);

      return () => window.removeEventListener('blur', cancel);
   });

   function start(event: ReactPointerEvent<SVGSVGElement>, index: number) {
      if (event.button !== 0 || dragRef.current) {
         return;
      }

      const point = localPoint(event, camera);

      if (!point) {
         return;
      }

      const vertex = vertices[index]!;
      dragRef.current = {
         index,
         pointerId: event.pointerId,
         original: vertices,
         camera,
         offset: { x: vertex.x - point.x, y: vertex.y - point.y },
         startScreen: { x: event.clientX, y: event.clientY },
         hasMoved: false,
      };

      setSelectedIndex(index);
      setDragCamera(camera);
      setError(null);
      onEditingChange(true);
      svgRef.current?.setPointerCapture(event.pointerId);
      svgRef.current?.focus();
      event.preventDefault();
   }

   function move(event: ReactPointerEvent<SVGSVGElement>) {
      const drag = dragRef.current;

      if (!drag || drag.pointerId !== event.pointerId) {
         return;
      }

      // Щелчок только выбирает вершину; небольшое дрожание не меняет координаты.
      if (
         !drag.hasMoved &&
         Math.hypot(
            event.clientX - drag.startScreen.x,
            event.clientY - drag.startScreen.y,
         ) < 3
      ) {
         return;
      }

      drag.hasMoved = true;

      const point = localPoint(event, drag.camera);

      if (!point) {
         return;
      }

      // Камера фиксируется на время жеста, поэтому вершина не убегает от мыши.
      const candidate = {
         x: Math.round((point.x + drag.offset.x) * 10) / 10,
         y: Math.round((point.y + drag.offset.y) * 10) / 10,
      };
      const result = movePolygonVertex(vertices, drag.index, candidate);
      setError(result.ok ? null : result.error);

      if (result.ok) {
         onChange(result.value);
      }
   }

   function addVertex() {
      const result = insertPolygonVertex(vertices, selected);
      setError(result.ok ? null : result.error);

      if (result.ok) {
         onChange(result.value);
         setSelectedIndex(selected + 1);
      }
   }

   function deleteVertex() {
      if (vertices.length <= 3) {
         return;
      }

      onChange(vertices.filter((_, index) => index !== selected));
      setSelectedIndex(Math.max(0, selected - 1));
      setError(null);
   }

   function changeCoordinate(
      index: number,
      axis: 'x' | 'y',
      text: string,
   ): string | null {
      const number = parseDecimal(text);

      if (!number.ok) {
         return number.error;
      }

      const result = movePolygonVertex(vertices, index, {
         ...vertices[index]!,
         [axis]: number.value,
      });

      if (!result.ok) {
         return result.error;
      }

      onChange(result.value);

      return null;
   }

   return (
      <div className="polygon-sketch">
         <svg
            ref={svgRef}
            viewBox="0 0 360 260"
            className="shape-preview"
            tabIndex={0}
            role="img"
            aria-label="Редактор вершин многоугольника"
            onPointerDown={(event) => {
               const target = event.target as SVGElement;
               const index = target.getAttribute('data-vertex');

               if (index !== null) {
                  start(event, Number(index));
               }
            }}
            onPointerMove={move}
            onPointerUp={(event) => {
               if (dragRef.current?.pointerId === event.pointerId) {
                  move(event);
                  release();
               }
            }}
            onPointerCancel={cancel}
            onLostPointerCapture={() => {
               if (dragRef.current) {
                  cancel();
               }
            }}
            onKeyDown={(event) => {
               if (event.key === 'Escape' && dragRef.current) {
                  event.preventDefault();
                  event.stopPropagation();
                  cancel();
               }

               if (event.key === 'Delete' && !dragRef.current) {
                  event.preventDefault();
                  event.stopPropagation();
                  deleteVertex();
               }
            }}
         >
            <polygon
               points={vertices
                  .map(
                     (point) =>
                        `${camera.x + point.x * camera.scale},${camera.y + point.y * camera.scale}`,
                  )
                  .join(' ')}
               fill="#f7f7f7"
               stroke="#555"
               strokeWidth={1.5}
            />
            {vertices.map((point, index) => {
               const x = camera.x + point.x * camera.scale;
               const y = camera.y + point.y * camera.scale;

               return (
                  <g key={index}>
                     <circle
                        cx={x}
                        cy={y}
                        r={7}
                        fill={index === selected ? '#555' : '#fff'}
                        stroke="#555"
                        data-vertex={index}
                        className="vertex-point"
                     >
                        <title>Вершина {index + 1}</title>
                     </circle>
                     <text x={x + 10} y={y - 10} className="vertex-number">
                        {index + 1}
                     </text>
                  </g>
               );
            })}
         </svg>
         <div className="sketch-actions">
            <button
               type="button"
               onClick={addVertex}
               disabled={Boolean(dragCamera) || vertices.length >= 64}
            >
               + Вершина
            </button>
            <button
               type="button"
               onClick={deleteVertex}
               disabled={Boolean(dragCamera) || vertices.length <= 3}
            >
               Удалить вершину {selected + 1}
            </button>
         </div>
         <p className="sketch-hint">Перетаскивайте точки, чтобы изменить контур.</p>
         {error && (
            <p className="error" role="status">
               {error}
            </p>
         )}
         <details className="vertex-coordinates">
            <summary>Координаты вершин</summary>
            <fieldset disabled={Boolean(dragCamera)}>
               <table>
                  <thead>
                     <tr>
                        <th>№</th>
                        <th>X, мм</th>
                        <th>Y, мм</th>
                     </tr>
                  </thead>
                  <tbody>
                     {vertices.map((point, index) => (
                        <tr key={index}>
                           <th scope="row">{index + 1}</th>
                           <td>
                              <PropertyField
                                 label={`X вершины ${index + 1}`}
                                 value={point.x}
                                 onCommit={(text) => changeCoordinate(index, 'x', text)}
                              />
                           </td>
                           <td>
                              <PropertyField
                                 label={`Y вершины ${index + 1}`}
                                 value={point.y}
                                 onCommit={(text) => changeCoordinate(index, 'y', text)}
                              />
                           </td>
                        </tr>
                     ))}
                  </tbody>
               </table>
            </fieldset>
         </details>
      </div>
   );
}
