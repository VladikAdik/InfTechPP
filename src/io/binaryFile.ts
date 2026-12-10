import { prepareDocument } from '../domain/document';
import type { Element2D, LayoutDocument, Point2D, Result, Shape2D } from '../domain/types';
import { downloadFile } from './downloadFile';

const SIGNATURE = 0x4c41594f; // ASCII «LAYO»
const FILE_VERSION = 1;
const RECTANGLE = 0;
const POLYGON = 1;
const FLOAT_BYTES = Float64Array.BYTES_PER_ELEMENT;
const POINT_BYTES = 2 * FLOAT_BYTES;
const HEADER_BYTES = 4 + 1 + POINT_BYTES + 4; // Сигнатура, версия, панель, число деталей.
const ELEMENT_BYTES = 4 * FLOAT_BYTES + 2; // ID, X, Y, угол, длина названия и тип формы.

export function serializeBinaryDocument(layout: LayoutDocument): ArrayBuffer {
   // Сначала считаем размер, чтобы выделить один буфер на весь файл.
   let size = HEADER_BYTES;

   for (const { name, shape } of layout.elements) {
      size += ELEMENT_BYTES + name.length * 2;
      size +=
         shape.kind === 'rectangle' ? POINT_BYTES : 1 + shape.vertices.length * POINT_BYTES;
   }

   const buffer = new ArrayBuffer(size);
   const view = new DataView(buffer);
   let offset = 0;

   function writeNumber(value: number) {
      view.setFloat64(offset, value, true);
      offset += FLOAT_BYTES;
   }

   // Сигнатура записывается в порядке букв. Остальные числа идут младшим байтом вперёд.
   view.setUint32(offset, SIGNATURE);
   offset += 4;
   view.setUint8(offset++, FILE_VERSION);
   writeNumber(layout.board.width);
   writeNumber(layout.board.height);
   view.setUint32(offset, layout.elements.length, true);
   offset += 4;

   for (const { id, name, pose, shape } of layout.elements) {
      writeNumber(id);

      // В допустимом названии до 80 символов, то есть до 160 кодовых единиц UTF-16.
      view.setUint8(offset++, name.length);

      for (let index = 0; index < name.length; index++) {
         view.setUint16(offset, name.charCodeAt(index), true);
         offset += 2;
      }

      writeNumber(pose.center.x);
      writeNumber(pose.center.y);
      writeNumber(pose.angleDeg);

      if (shape.kind === 'rectangle') {
         view.setUint8(offset++, RECTANGLE);
         writeNumber(shape.width);
         writeNumber(shape.height);
      } else {
         view.setUint8(offset++, POLYGON);
         view.setUint8(offset++, shape.vertices.length);

         for (const { x, y } of shape.vertices) {
            writeNumber(x);
            writeNumber(y);
         }
      }
   }

   return buffer;
}

export function parseBinaryDocument(buffer: ArrayBuffer): Result<LayoutDocument> {
   const view = new DataView(buffer);
   let offset = 0;

   function readNumber(): number {
      const value = view.getFloat64(offset, true);
      offset += FLOAT_BYTES;

      return value;
   }

   try {
      if (view.getUint32(offset) !== SIGNATURE) {
         return { ok: false, error: 'Файл не является двоичной компоновкой' };
      }

      offset += 4;

      if (view.getUint8(offset++) !== FILE_VERSION) {
         return { ok: false, error: 'Неподдерживаемая версия двоичного файла' };
      }

      const board = { width: readNumber(), height: readNumber() };
      const count = view.getUint32(offset, true);
      offset += 4;
      const elements: Element2D[] = [];

      // Читаем поля в том же порядке, в котором записали их.
      for (let index = 0; index < count; index++) {
         const id = readNumber();
         const nameLength = view.getUint8(offset++);
         let name = '';

         for (let char = 0; char < nameLength; char++) {
            name += String.fromCharCode(view.getUint16(offset, true));
            offset += 2;
         }

         const pose = {
            center: { x: readNumber(), y: readNumber() },
            angleDeg: readNumber(),
         };
         const kind = view.getUint8(offset++);
         let shape: Shape2D;

         if (kind === RECTANGLE) {
            shape = { kind: 'rectangle', width: readNumber(), height: readNumber() };
         } else if (kind === POLYGON) {
            const vertexCount = view.getUint8(offset++);
            const vertices: Point2D[] = [];

            for (let vertex = 0; vertex < vertexCount; vertex++) {
               vertices.push({ x: readNumber(), y: readNumber() });
            }

            shape = { kind: 'polygon', vertices };
         } else {
            return { ok: false, error: 'Неизвестный тип фигуры в двоичном файле' };
         }

         elements.push({ id, name, pose, shape });
      }

      if (offset !== view.byteLength) {
         return { ok: false, error: 'В двоичном файле есть лишние данные' };
      }

      // После чтения проверяем размеры, ID и геометрию так же, как для .txt.
      return prepareDocument({ schemaVersion: 1, units: 'mm', board, elements });
   } catch (error) {
      // DataView выбрасывает RangeError, если очередное поле обрывается.
      if (error instanceof RangeError) {
         return { ok: false, error: 'Двоичный файл пуст или обрывается' };
      }

      throw error;
   }
}

export function saveBinaryFile(layout: LayoutDocument) {
   const buffer = serializeBinaryDocument(layout);
   const file = new Blob([buffer], { type: 'application/octet-stream' });

   downloadFile(file, 'komponovka.bin');
}

export async function loadBinaryFile(file: File): Promise<Result<LayoutDocument>> {
   let buffer: ArrayBuffer;

   try {
      buffer = await file.arrayBuffer();
   } catch {
      return { ok: false, error: 'Не удалось прочитать выбранный файл' };
   }

   return parseBinaryDocument(buffer);
}
