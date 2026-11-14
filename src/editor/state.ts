import { createEmptyDocument } from '../domain/defaults';
import type { Element2D, LayoutDocument, Point2D } from '../domain/types';

export type PointerInteraction =
   | Readonly<{ kind: 'idle' }>
   | Readonly<{
        kind: 'move' | 'rotate';
        pointerId: number;
        startPointer: Point2D;
        original: Element2D;
        preview: Element2D;
        scale: number;
        hasMoved: boolean;
     }>;

export type EditorState = Readonly<{
   document: LayoutDocument;
   selectedElementId: number | null;
   nextElementId: number;
   revision: number;
   zoomFactor: number;
   gridVisible: boolean;
   error: string | null;
   interaction: PointerInteraction;
}>;

// Новый редактор открывается с пустой панелью и без выделения.
export function createEditorState(
   document: LayoutDocument = createEmptyDocument(),
): EditorState {
   const maxElementId = document.elements.reduce(
      (maximum, element) => Math.max(maximum, element.id),
      0,
   );

   return {
      document,
      selectedElementId: null,
      nextElementId: maxElementId + 1,
      revision: 0,
      zoomFactor: 1,
      gridVisible: true,
      error: null,
      interaction: { kind: 'idle' },
   };
}
