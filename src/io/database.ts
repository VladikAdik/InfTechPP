import { prepareDocument } from '../domain/document';
import type { LayoutDocument, Result } from '../domain/types';

type DatabaseResult<T> = Result<T> & { status?: number };

async function requestLayout(
   url: string,
   options?: RequestInit,
): Promise<DatabaseResult<Response>> {
   let response: Response;

   try {
      response = await fetch(url, { ...options, cache: 'no-store' });
   } catch {
      return { ok: false, error: 'Сервер базы недоступен' };
   }

   if (response.ok) {
      return { ok: true, value: response };
   }

   // FastAPI возвращает причину отказа в detail. Прокси может вернуть пустой ответ.
   const message = (await response.json().catch(() => null)) as { detail?: unknown } | null;

   if (typeof message?.detail === 'string') {
      return { ok: false, error: message.detail, status: response.status };
   }

   return { ok: false, error: 'Не удалось выполнить запрос к серверу базы' };
}

export async function listDatabaseLayouts(): Promise<Result<string[]>> {
   const result = await requestLayout('/api/layouts');

   if (!result.ok) {
      return result;
   }

   const names: unknown = await result.value.json().catch(() => null);

   if (!Array.isArray(names) || !names.every((name) => typeof name === 'string')) {
      return { ok: false, error: 'Сервер базы вернул некорректный список' };
   }

   return { ok: true, value: names };
}

export async function saveToDatabase(
   name: string,
   layout: LayoutDocument,
   overwrite = false,
): Promise<DatabaseResult<void>> {
   // Передаём название как параметр, чтобы работали пробелы и символы вроде «/».
   const query = new URLSearchParams({ name, overwrite: String(overwrite) });
   const result = await requestLayout(`/api/layout?${query}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(layout),
   });

   if (!result.ok) {
      return result;
   }

   return result.value.status === 204
      ? { ok: true, value: undefined }
      : { ok: false, error: 'Сервер базы не подтвердил сохранение' };
}

export async function openFromDatabase(name: string): Promise<Result<LayoutDocument>> {
   const query = new URLSearchParams({ name });
   const result = await requestLayout(`/api/layout?${query}`);

   if (!result.ok) {
      return result;
   }

   try {
      return prepareDocument(await result.value.json());
   } catch {
      return { ok: false, error: 'Сервер базы вернул некорректный ответ' };
   }
}
