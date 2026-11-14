import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { PointerPosition, PointerStart } from '../editor/interaction';
import type { Viewport } from '../geometry/viewport';
import { screenToWorld } from '../geometry/viewport';

type Options = {
   viewport: Viewport;
   onBeforeStart: () => boolean;
   onStart: (sample: PointerStart) => void;
   onMove: (sample: PointerPosition) => void;
   onFinish: (sample: PointerPosition) => void;
   onCancel: () => void;
};

type Capture = {
   pointerId: number;
   viewport: Viewport;
   element: HTMLDivElement;
   width: number;
   height: number;
};

// Здесь только события браузера. Расчёт жеста и его результат находятся в editor/.
export function usePointerInteraction(options: Options) {
   const latest = useRef(options);
   const capture = useRef<Capture | null>(null);

   useLayoutEffect(() => {
      latest.current = options;
   });

   function position(event: PointerEvent, active: Capture): PointerPosition {
      const bounds = active.element.getBoundingClientRect();
      const screen = {
         x: event.clientX - bounds.left + active.element.scrollLeft,
         y: event.clientY - bounds.top + active.element.scrollTop,
      };

      return {
         pointerId: event.pointerId,
         point: screenToWorld(screen, active.viewport),
      };
   }

   function release() {
      const active = capture.current;
      capture.current = null;

      if (active?.element.hasPointerCapture(active.pointerId)) {
         active.element.releasePointerCapture(active.pointerId);
      }
   }

   function cancel() {
      if (!capture.current) {
         return;
      }

      release();
      latest.current.onCancel();
   }

   useEffect(() => {
      function move(event: PointerEvent) {
         const active = capture.current;

         if (!active || active.pointerId !== event.pointerId) {
            return;
         }

         if (
            active.width !== active.element.clientWidth ||
            active.height !== active.element.clientHeight
         ) {
            cancel();

            return;
         }

         latest.current.onMove(position(event, active));
      }

      function finish(event: PointerEvent) {
         const active = capture.current;

         if (!active || active.pointerId !== event.pointerId) {
            return;
         }

         // Проверяем размер сразу: ResizeObserver может ещё не обновить React.
         if (
            active.width !== active.element.clientWidth ||
            active.height !== active.element.clientHeight
         ) {
            cancel();

            return;
         }

         const sample = position(event, active);
         release();
         latest.current.onFinish(sample);
      }

      function lost(event: PointerEvent) {
         if (capture.current?.pointerId === event.pointerId) {
            cancel();
         }
      }

      function keyDown(event: KeyboardEvent) {
         if (event.key === 'Escape' && capture.current) {
            event.preventDefault();
            cancel();
         }
      }

      // Захват и события окна продолжают жест за пределами контура и панели.
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', lost);
      window.addEventListener('lostpointercapture', lost);
      window.addEventListener('blur', cancel);
      window.addEventListener('resize', cancel);
      window.addEventListener('keydown', keyDown);

      return () => {
         window.removeEventListener('pointermove', move);
         window.removeEventListener('pointerup', finish);
         window.removeEventListener('pointercancel', lost);
         window.removeEventListener('lostpointercapture', lost);
         window.removeEventListener('blur', cancel);
         window.removeEventListener('resize', cancel);
         window.removeEventListener('keydown', keyDown);
         cancel();
      };
   }, []);

   // При изменении вида исходное преобразование курсора перестаёт быть верным.
   useEffect(() => {
      cancel();
   }, [options.viewport.scale, options.viewport.offset.x, options.viewport.offset.y]);

   function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
      if (event.button !== 0 || capture.current || !latest.current.onBeforeStart()) {
         return;
      }

      const active = {
         pointerId: event.pointerId,
         viewport: latest.current.viewport,
         element: event.currentTarget,
         width: event.currentTarget.clientWidth,
         height: event.currentTarget.clientHeight,
      };

      capture.current = active;
      active.element.setPointerCapture(event.pointerId);
      event.preventDefault();

      latest.current.onStart({
         ...position(event.nativeEvent, active),
         scale: active.viewport.scale,
      });
   }

   return { onPointerDown };
}
