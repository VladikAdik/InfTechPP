import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

let backend;
let editor;
let stopping = false;
let finish;
const stopRequested = new Promise((done) => {
   finish = done;
});

function requestStop() {
   stopping = true;
   finish();
}

process.once('SIGINT', requestStop);
process.once('SIGTERM', requestStop);

function start(command, args, stdio) {
   const child = spawn(command, args, { stdio });
   const closed = new Promise((done) => {
      child.once('error', (error) => done({ code: 1, error }));
      child.once('close', (code) => done({ code: code ?? 1 }));
   });

   return { child, closed };
}

async function hasLayoutApi(address) {
   let response;

   try {
      response = await fetch(new URL('/api/layouts', address), {
         signal: AbortSignal.timeout(1500),
      });
   } catch (error) {
      if (error.cause?.code === 'ECONNREFUSED') {
         return false;
      }

      throw error;
   }

   const names = await response.json().catch(() => null);

   if (
      response.ok &&
      Array.isArray(names) &&
      names.every((name) => typeof name === 'string')
   ) {
      return true;
   }

   throw new Error(`Адрес ${address.origin} занят сервисом без API компоновок.`);
}

async function waitForApi(address) {
   for (let attempt = 0; attempt < 50 && !stopping; attempt++) {
      if (await hasLayoutApi(address)) {
         return;
      }

      await delay(150);
   }

   if (!stopping) {
      throw new Error('FastAPI не запустился вовремя. Проверьте сообщения сервера выше.');
   }
}

async function startApi() {
   const address = new URL(process.env.LAYOUT_API_URL ?? 'http://127.0.0.1:8000');

   if (address.protocol !== 'http:' || address.hostname !== '127.0.0.1') {
      console.log('Редактор использует API из LAYOUT_API_URL.');
      return;
   }

   if (await hasLayoutApi(address)) {
      // У базы уже есть владелец. Используем его и оставляем работать при выходе.
      console.log(`FastAPI уже запущен на ${address.origin}.`);
      return;
   }

   if (stopping) {
      return;
   }

   const python = resolve(
      process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python',
   );

   if (!existsSync(python)) {
      throw new Error(
         'Создайте окружение .venv и установите backend/requirements.txt по README.',
      );
   }

   backend = start(
      python,
      ['-m', 'backend.dev', address.port || '80'],
      ['pipe', 'inherit', 'inherit'],
   );
   await Promise.race([
      waitForApi(address),
      backend.closed.then(({ error }) => {
         throw error ?? new Error('FastAPI завершился до запуска редактора.');
      }),
      stopRequested,
   ]);
}

try {
   const args = process.argv.slice(2);
   const infoOnly = args.some((arg) => ['-h', '--help', '-v', '--version'].includes(arg));

   if (!infoOnly) {
      await startApi();
   }

   if (!stopping) {
      editor = start(
         process.execPath,
         ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', ...args],
         'inherit',
      );
      const result = await Promise.race([
         editor.closed,
         backend?.closed.then(({ error }) => ({
            code: 1,
            error: error ?? new Error('FastAPI завершился.'),
         })) ?? stopRequested,
         stopRequested,
      ]);

      if (!stopping && result) {
         if (result.error) {
            throw result.error;
         }

         process.exitCode = result.code;
      }
   }
} catch (error) {
   if (!stopping) {
      console.error(error.message);
      process.exitCode = 1;
   }
} finally {
   requestStop();
   backend?.child.stdin.destroy();

   if (editor?.child.exitCode === null && editor.child.signalCode === null) {
      editor.child.kill();
   }

   await Promise.all([editor?.closed, backend?.closed]);
}
