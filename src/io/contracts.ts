import type { LayoutDocument, Result } from '../domain/types';

// Только контракт будущих форматов. Реализаций чтения, записи и кодирования нет.
export interface DocumentCodec<Payload> {
   encode(document: LayoutDocument): Result<Payload>;
   decode(payload: Payload): Result<unknown>;
}

export type TextDocumentCodec = DocumentCodec<string>;

export type BinaryDocumentCodec = DocumentCodec<Uint8Array>;