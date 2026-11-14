import { Group, Layer, Rect, Stage } from 'react-konva';
import type { LayoutDocument } from '../domain/types';
import type { PointerPosition, PointerStart } from '../editor/interaction';
import { fitViewport, VIEWPORT_PADDING_PX } from '../geometry/viewport';
import { ElementView } from './ElementView';
import { Grid } from './Grid';
import { useContainerSize } from './useContainerSize';
import { usePointerInteraction } from './usePointerInteraction';

type Props = {
   document: LayoutDocument;
   selectedId: number | null;
   zoomFactor: number;
   gridVisible: boolean;
   interacting: boolean;
   onBeforeStart: () => boolean;
   onStart: (sample: PointerStart) => void;
   onMove: (sample: PointerPosition) => void;
   onFinish: (sample: PointerPosition) => void;
   onCancel: () => void;
   onZoom: (factor: number) => void;
   onToggleGrid: () => void;
};

export function Workspace({
   document,
   selectedId,
   zoomFactor,
   gridVisible,
   interacting,
   onBeforeStart,
   onStart,
   onMove,
   onFinish,
   onCancel,
   onZoom,
   onToggleGrid,
}: Props) {
   const { ref, size } = useContainerSize();
   const { board, elements } = document;
   const fitted = fitViewport(board, size.width, size.height, zoomFactor);

   // Увеличенное поле прокручивается, поэтому края панели остаются доступны.
   const padding = 2 * VIEWPORT_PADDING_PX;
   const stageWidth = Math.max(
      size.width,
      Math.ceil(board.width * fitted.scale + padding),
   );
   const stageHeight = Math.max(
      size.height,
      Math.ceil(board.height * fitted.scale + padding),
   );

   const viewport = {
      scale: fitted.scale,
      offset: {
         x: (stageWidth - board.width * fitted.scale) / 2,
         y: (stageHeight - board.height * fitted.scale) / 2,
      },
   };

   const { onPointerDown } = usePointerInteraction({
      viewport,
      onBeforeStart,
      onStart,
      onMove,
      onFinish,
      onCancel,
   });

   return (
      <section className="workspace" aria-label="Рабочее поле">
         <div className="canvas-toolbar">
            <button
               onClick={onToggleGrid}
               aria-pressed={gridVisible}
               disabled={interacting}
            >
               Сетка
            </button>
            <button
               onClick={() => onZoom(zoomFactor - 0.25)}
               disabled={interacting || zoomFactor <= 0.5}
               aria-label="Уменьшить масштаб"
            >
               −
            </button>
            <button
               onClick={() => onZoom(1)}
               title="Показать панель целиком"
               aria-label="Сбросить масштаб"
               disabled={interacting}
            >
               {Math.round(zoomFactor * 100)}%
            </button>
            <button
               onClick={() => onZoom(zoomFactor + 0.25)}
               disabled={interacting || zoomFactor >= 1.5}
               aria-label="Увеличить масштаб"
            >
               +
            </button>
         </div>
         <div
            className="canvas-area"
            ref={ref}
            data-testid="canvas-area"
            role="img"
            aria-label="Панель с контурами деталей"
            onPointerDown={onPointerDown}
            data-interacting={interacting}
         >
            <Stage width={stageWidth} height={stageHeight}>
               <Layer>
                  <Group
                     x={viewport.offset.x}
                     y={viewport.offset.y}
                     scaleX={viewport.scale}
                     scaleY={viewport.scale}
                  >
                     <Rect
                        width={board.width}
                        height={board.height}
                        fill="#fff"
                        stroke="#aaa"
                        strokeWidth={1}
                        strokeScaleEnabled={false}
                     />
                     {gridVisible && <Grid board={board} scale={viewport.scale} />}
                     {elements.map((element) => (
                        <ElementView
                           key={element.id}
                           element={element}
                           selected={element.id === selectedId}
                           scale={viewport.scale}
                        />
                     ))}
                  </Group>
               </Layer>
            </Stage>
         </div>
      </section>
   );
}
