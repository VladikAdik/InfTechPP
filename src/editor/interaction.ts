import type { Point2D } from '../domain/types';
import { clampCenter, EPS_MM, isInsideBoard } from '../geometry/bounds';
import { pickElement } from '../geometry/hitTest';
import { angleFromPointer, getRotationControl } from '../geometry/rotation';
import type { EditorState } from './state';

export type PointerPosition = Readonly<{ pointerId: number; point: Point2D }>;

export type PointerStart = PointerPosition & Readonly<{ scale: number }>;

export function beginInteraction(state: EditorState, sample: PointerStart): EditorState {
   if (
      !Number.isFinite(sample.scale) ||
      sample.scale <= 0 ||
      ![sample.point.x, sample.point.y].every(Number.isFinite)
   ) {
      return state;
   }

   const selected = state.document.elements.find(
      (element) => element.id === state.selectedElementId,
   );
   const handle = selected ? getRotationControl(selected, sample.scale).handle : null;
   const tolerance = 6 / sample.scale;
   const rotates =
      handle !== null &&
      Math.hypot(sample.point.x - handle.x, sample.point.y - handle.y) <= tolerance;
   const id =
      rotates && selected
         ? selected.id
         : pickElement(state.document.elements, sample.point, tolerance);
   const element = state.document.elements.find((element) => element.id === id);

   if (!element) {
      return { ...state, selectedElementId: null, error: null };
   }

   return {
      ...state,
      selectedElementId: element.id,
      error: null,
      interaction: {
         kind: rotates ? 'rotate' : 'move',
         pointerId: sample.pointerId,
         startPointer: sample.point,
         original: element,
         preview: element,
         scale: sample.scale,
         hasMoved: false,
      },
   };
}

export function previewInteraction(
   state: EditorState,
   sample: PointerPosition,
): EditorState {
   const interaction = state.interaction;

   if (
      interaction.kind === 'idle' ||
      interaction.pointerId !== sample.pointerId ||
      ![sample.point.x, sample.point.y].every(Number.isFinite)
   ) {
      return state;
   }

   const deltaX = sample.point.x - interaction.startPointer.x;
   const deltaY = sample.point.y - interaction.startPointer.y;

   // Небольшое дрожание мыши при щелчке не должно двигать деталь.
   if (!interaction.hasMoved && Math.hypot(deltaX, deltaY) * interaction.scale < 3) {
      return state;
   }

   const original = interaction.original;
   let preview = interaction.preview;

   if (interaction.kind === 'move') {
      // Считаем сдвиг от точки захвата, а не притягиваем центр к курсору.
      const center = clampCenter(
         original,
         {
            x: original.pose.center.x + deltaX,
            y: original.pose.center.y + deltaY,
         },
         state.document.board,
      );

      if (center) {
         preview = { ...original, pose: { ...original.pose, center } };
      }
   } else {
      const distanceToCenter = Math.hypot(
         sample.point.x - original.pose.center.x,
         sample.point.y - original.pose.center.y,
      );

      if (distanceToCenter > EPS_MM) {
         const angleDeg = angleFromPointer(
            original,
            interaction.startPointer,
            sample.point,
         );
         const candidate = { ...original, pose: { ...original.pose, angleDeg } };

         // При недопустимом повороте оставляем последний допустимый угол.
         if (isInsideBoard(candidate, state.document.board)) {
            preview = candidate;
         }
      }
   }

   return { ...state, interaction: { ...interaction, preview, hasMoved: true } };
}
