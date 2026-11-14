import type { Board2D, Point2D } from '../domain/types';

export type Viewport = Readonly<{ scale: number; offset: Point2D }>;

export const VIEWPORT_PADDING_PX = 32;

export function fitViewport(
   board: Board2D,
   widthPx: number,
   heightPx: number,
   zoomFactor: number,
): Viewport {
   // Сначала вписываем всю панель, затем применяем выбранное приближение.
   const availableWidth = Math.max(1, widthPx - 2 * VIEWPORT_PADDING_PX);
   const availableHeight = Math.max(1, heightPx - 2 * VIEWPORT_PADDING_PX);
   const fitScale = Math.min(
      availableWidth / board.width,
      availableHeight / board.height,
   );
   const scale = fitScale * zoomFactor;

   return {
      scale,
      offset: {
         x: (widthPx - board.width * scale) / 2,
         y: (heightPx - board.height * scale) / 2,
      },
   };
}

export function screenToWorld(point: Point2D, viewport: Viewport): Point2D {
   return {
      x: (point.x - viewport.offset.x) / viewport.scale,
      y: (point.y - viewport.offset.y) / viewport.scale,
   };
}

export function worldToScreen(point: Point2D, viewport: Viewport): Point2D {
   return {
      x: viewport.offset.x + point.x * viewport.scale,
      y: viewport.offset.y + point.y * viewport.scale,
   };
}
