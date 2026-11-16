import { copyDocument, prepareDocument } from '../domain/document';
import type { LayoutDocument, Result } from '../domain/types';

// Обычный JSON с отступами: файл можно открыть и прочитать в текстовом редакторе.
export function serializeDocument(layout: LayoutDocument): string {
   return JSON.stringify(copyDocument(layout), null, 3) + '\n';
}

export function parseDocument(text: string): Result<LayoutDocument> {
   let data: unknown;

   try {
      // trim убирает также BOM, который могут добавлять текстовые редакторы.
      data = JSON.parse(text.trim());
   } catch {
      return { ok: false, error: 'В файле некорректный JSON или файл пуст' };
   }

   // Проверяем не только текст, но и размеры, ID, формы и границы панели.
   return prepareDocument(data);
}

export function saveTextFile(layout: LayoutDocument) {
   const text = serializeDocument(layout);
   const file = new Blob([text], { type: 'text/plain;charset=utf-8' });
   const url = URL.createObjectURL(file);
   const link = document.createElement('a');

   link.href = url;
   link.download = 'komponovka.txt';
   document.body.append(link);
   link.click();
   link.remove();

   // Освобождаем временный адрес после начала скачивания.
   setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function loadTextFile(file: File): Promise<Result<LayoutDocument>> {
   let text: string;

   try {
      text = await file.text();
   } catch {
      return { ok: false, error: 'Не удалось прочитать выбранный файл' };
   }

   return parseDocument(text);
}
