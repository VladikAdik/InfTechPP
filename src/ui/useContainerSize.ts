import { useLayoutEffect, useRef, useState } from 'react';

export function useContainerSize() {
   // Размеры берём у самого поля, чтобы учитывать боковые панели и окно.
   const ref = useRef<HTMLDivElement>(null);
   const [size, setSize] = useState({ width: 1, height: 1 });

   useLayoutEffect(() => {
      const element = ref.current;

      if (!element) {
         return;
      }

      const observer = new ResizeObserver(([entry]) => {
         if (!entry) {
            return;
         }

         const width = Math.max(1, Math.floor(entry.contentRect.width));
         const height = Math.max(1, Math.floor(entry.contentRect.height));

         setSize((previous) =>
            previous.width === width && previous.height === height
               ? previous
               : { width, height },
         );
      });
      observer.observe(element);

      return () => observer.disconnect();
   }, []);

   return { ref, size };
}
