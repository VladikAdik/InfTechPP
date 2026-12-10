import { describe, expect, it, vi } from 'vitest';
import { createEmptyDocument } from '../domain/defaults';
import type { LayoutDocument } from '../domain/types';
import { loadBinaryFile, parseBinaryDocument, serializeBinaryDocument } from './binaryFile';

const layout: LayoutDocument = {
   ...createEmptyDocument(),
   elements: [
      {
         id: 2 ** 40,
         name: 'Деталь «А» 🧩',
         shape: { kind: 'rectangle', width: 120.25, height: 50.4 },
         pose: { center: { x: 100.75, y: 200.5 }, angleDeg: 33.3 },
      },
      {
         id: 9,
         name: '▲'.repeat(79) + '\ud800',
         shape: {
            kind: 'polygon',
            vertices: [
               { x: -25, y: -12.5 },
               { x: 25, y: -12.5 },
               { x: 0, y: 12.5 },
            ],
         },
         pose: { center: { x: 450.25, y: 300 }, angleDeg: 275.75 },
      },
   ],
};

describe('Двоичный файл компоновки', () => {
   it('записывает заголовок и размеры пустой панели в двоичные поля', () => {
      const empty = createEmptyDocument();
      const view = new DataView(serializeBinaryDocument(empty));

      expect(view.byteLength).toBe(25);
      expect(new Uint8Array(view.buffer, 0, 5)).toEqual(Uint8Array.of(76, 65, 89, 79, 1));
      expect(view.getFloat64(5, true)).toBe(empty.board.width);
      expect(view.getFloat64(13, true)).toBe(empty.board.height);
      expect(view.getUint32(21, true)).toBe(0);
      expect(parseBinaryDocument(view.buffer)).toEqual({ ok: true, value: empty });
   });

   it('восстанавливает обе формы, имена, большие ID, дробные значения и порядок', async () => {
      const file = new File([serializeBinaryDocument(layout)], 'komponovka.bin');

      expect(await loadBinaryFile(file)).toEqual({ ok: true, value: layout });
   });

   it('отклоняет файл, оборванный в любой точке', () => {
      const buffer = serializeBinaryDocument(layout);

      for (let length = 0; length < buffer.byteLength; length++) {
         expect(parseBinaryDocument(buffer.slice(0, length)).ok).toBe(false);
      }
   });

   it('отклоняет неверную сигнатуру, версию и код формы', () => {
      const signature = serializeBinaryDocument(layout);
      new DataView(signature).setUint8(0, 0);
      expect(parseBinaryDocument(signature)).toEqual({
         ok: false,
         error: 'Файл не является двоичной компоновкой',
      });

      const version = serializeBinaryDocument(layout);
      new DataView(version).setUint8(4, 99);
      expect(parseBinaryDocument(version)).toEqual({
         ok: false,
         error: 'Неподдерживаемая версия двоичного файла',
      });

      const shape = serializeBinaryDocument(layout);
      // После заголовка идут ID, длина и символы имени, X, Y и угол.
      const shapeOffset = 25 + 8 + 1 + 'Деталь «А» 🧩'.length * 2 + 24;
      new DataView(shape).setUint8(shapeOffset, 99);
      expect(parseBinaryDocument(shape)).toEqual({
         ok: false,
         error: 'Неизвестный тип фигуры в двоичном файле',
      });
   });

   it('отклоняет лишние байты и геометрию за границей панели', () => {
      const buffer = serializeBinaryDocument(layout);
      const extended = new Uint8Array(buffer.byteLength + 1);
      extended.set(new Uint8Array(buffer));

      expect(parseBinaryDocument(extended.buffer)).toEqual({
         ok: false,
         error: 'В двоичном файле есть лишние данные',
      });

      new DataView(buffer).setFloat64(5, 10, true);
      expect(parseBinaryDocument(buffer)).toEqual({
         ok: false,
         error: expect.stringContaining('выходит за границы панели'),
      });
   });

   it('возвращает понятную ошибку, если файл не читается', async () => {
      const file = new File([], 'komponovka.bin');
      vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('Read failed'));

      expect(await loadBinaryFile(file)).toEqual({
         ok: false,
         error: 'Не удалось прочитать выбранный файл',
      });
   });
});
