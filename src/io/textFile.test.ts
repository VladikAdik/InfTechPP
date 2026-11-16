import { describe, expect, it, vi } from 'vitest';
import { createEmptyDocument, createPolygon } from '../domain/defaults';
import { createPolygonTemplate } from '../geometry/polygon';
import type { LayoutDocument } from '../domain/types';
import { loadTextFile, parseDocument, serializeDocument } from './textFile';

function mixedDocument(): LayoutDocument {
   const board = { width: 900, height: 700 };
   const polygon = createPolygon(11, board, createPolygonTemplate(5), 'Контур «Б»');

   if (!polygon.ok) {
      throw new Error(polygon.error);
   }

   return {
      ...createEmptyDocument(board),
      elements: [
         {
            id: 3,
            name: 'Корпус "А"\nнижний',
            shape: { kind: 'rectangle', width: 120.5, height: 70.25 },
            pose: { center: { x: 200.25, y: 150.5 }, angleDeg: 23.4 },
         },
         { ...polygon.value, pose: { center: { x: 600, y: 350 }, angleDeg: 275.75 } },
      ],
   };
}

describe('Текстовый файл компоновки', () => {
   it('восстанавливает обе формы, порядок, дробные параметры и названия', () => {
      const original = mixedDocument();
      const text = serializeDocument(original);
      const restored = parseDocument(text);

      expect(restored).toEqual({ ok: true, value: original });
      expect(text).toContain('Корпус');
      expect(restored.ok && restored.value.elements).not.toBe(original.elements);
   });

   it('сохраняет пустую панель без состояния интерфейса', () => {
      const layout = createEmptyDocument();
      const text = serializeDocument({ ...layout, zoomFactor: 1.5 } as LayoutDocument);

      expect(parseDocument(text)).toEqual({ ok: true, value: layout });
      expect(text).not.toContain('zoomFactor');
   });

   it('читает UTF-8 файл с BOM и переводами строк Windows', async () => {
      const layout = mixedDocument();
      const text = '\uFEFF' + serializeDocument(layout).replaceAll('\n', '\r\n');
      const file = new File([text], 'компоновка.txt', { type: 'text/plain' });

      expect(await loadTextFile(file)).toEqual({ ok: true, value: layout });
   });

   it.each(['', 'не компоновка', '{"board":', 'null', '{"schemaVersion": 99}'])(
      'возвращает ошибку для повреждённого или чужого файла %j',
      (text) => {
         expect(parseDocument(text).ok).toBe(false);
      },
   );

   it('не принимает корректный JSON с недопустимой геометрией', () => {
      const layout = mixedDocument();
      const text = JSON.stringify({ ...layout, board: { width: 10, height: 10 } });

      expect(parseDocument(text).ok).toBe(false);
   });

   it('возвращает понятную ошибку при отказе чтения файла', async () => {
      const file = new File([], 'layout.txt');
      vi.spyOn(file, 'text').mockRejectedValue(new Error('Read failed'));

      expect(await loadTextFile(file)).toEqual({
         ok: false,
         error: 'Не удалось прочитать выбранный файл',
      });
   });
});
