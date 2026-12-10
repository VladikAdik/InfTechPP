export function downloadFile(file: Blob, name: string) {
   const url = URL.createObjectURL(file);
   const link = document.createElement('a');

   link.href = url;
   link.download = name;
   document.body.append(link);
   link.click();
   link.remove();

   // Освобождаем временный адрес после запуска скачивания.
   setTimeout(() => URL.revokeObjectURL(url), 1000);
}
