// Interruptor de la temporada navideña. Ponerlo en false apaga la nieve, Santa y los mensajes de venta navideños.
export const TEMPORADA_NAVIDAD = true;

// Mensajes de felicitación que se muestran al guardar una venta durante la temporada (rotan por semilla).
export const FRASES_NAVIDAD = [
  '¡Felicidades por tu venta! Feliz Navidad 🎄',
  '¡Qué buena venta! Que la Navidad llegue con más ventas 🎁',
  '¡Así se cierra el año! Feliz Navidad, campeón 🔔',
  '¡Venta registrada con espíritu navideño! Sigue brillando ✨',
  '¡Muy bien! Cada venta suma para una gran Navidad 🛷',
];

// Mensaje especial de fechas señaladas (se muestra en el banner en lugar de la frase del día).
export function mensajeFechaEspecial(fecha: Date): string | null {
  if (!TEMPORADA_NAVIDAD || fecha.getFullYear() !== 2026) return null;
  const dia = `${fecha.getMonth() + 1}-${fecha.getDate()}`;
  if (dia === '12-7') return '¡Feliz día de las velitas! 🕯️ Que la luz de cada venta ilumine tu hogar y tu equipo.';
  if (dia === '12-24') return '¡Feliz Navidad, feliz Navidad! 🎄 Gracias por tu esfuerzo este año; que esta noche esté llena de paz y de los tuyos.';
  if (dia === '12-31') return '¡Feliz fin de año y próspero año nuevo! 🎆 Gracias por cada venta de este año. ¡Que el próximo sea aún mejor!';
  return null;
}
