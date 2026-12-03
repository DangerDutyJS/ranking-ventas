'use client';

import { useEffect, useState } from 'react';

// Día de 6:00 a 17:59 (hora del dispositivo); de 18:00 a 5:59 es de noche.
export function esDeNoche(ahora: Date = new Date()): boolean {
  const h = ahora.getHours();
  return h < 6 || h >= 18;
}

// Arranca en noche (igual que el servidor, sin desajuste de hidratación) y se actualiza al montar y cada minuto.
export function useEsDeNoche(): boolean {
  const [noche, setNoche] = useState(true);
  useEffect(() => {
    const actualizar = () => setNoche(esDeNoche());
    actualizar();
    const id = setInterval(actualizar, 60_000);
    return () => clearInterval(id);
  }, []);
  return noche;
}
