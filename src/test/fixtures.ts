import { createEmptyDocument } from '../domain/defaults';
import type { LayoutDocument } from '../domain/types';

// Данные только для автоматических проверок; приложение их не использует.
export function createTestDocument(): LayoutDocument {
   return {
      ...createEmptyDocument(),
      elements: [
         {
            id: 1,
            name: 'Тестовая деталь 1',
            shape: { kind: 'rectangle', width: 180, height: 80 },
            pose: { center: { x: 170, y: 150 }, angleDeg: 0 },
         },
         {
            id: 2,
            name: 'Тестовая деталь 2',
            shape: { kind: 'rectangle', width: 200, height: 140 },
            pose: { center: { x: 440, y: 310 }, angleDeg: 15 },
         },
         {
            id: 3,
            name: 'Тестовая деталь 3',
            shape: { kind: 'rectangle', width: 140, height: 180 },
            pose: { center: { x: 190, y: 410 }, angleDeg: 0 },
         },
      ],
   };
}
