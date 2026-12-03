import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Adornos navideños pequeños para el dashboard. Solo SVG y CSS; decorativos (aria-hidden), no reciben clics.
// Se usan únicamente con TEMPORADA_NAVIDAD activa.

const PUNTAS_ESTRELLA = '12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6';

export function Estrella({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <polygon points={PUNTAS_ESTRELLA} fill="#D4AF37" stroke="#8A6A24" strokeWidth="0.8" strokeLinejoin="round" />
    </svg>
  );
}

export function BolaNavidad({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="10" y="1" width="4" height="4" rx="1" fill="#D4AF37" />
      <circle cx="12" cy="13" r="9" fill="#C8102E" />
      <ellipse cx="9" cy="10" rx="2.6" ry="1.8" fill="#FFFFFF" opacity="0.55" />
    </svg>
  );
}

export function RegaloNavidad({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="9" width="18" height="12" rx="1.5" fill="#C8102E" />
      <rect x="2" y="6" width="20" height="4" rx="1" fill="#D4AF37" />
      <rect x="11" y="6" width="2" height="15" fill="#D4AF37" />
      <path d="M12 6C9 1 5 3 8 6M12 6C15 1 19 3 16 6" fill="none" stroke="#D4AF37" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// Guirnalda de luces y campanas: las luces parpadean en distintos ritmos (CSS local, se apaga con reducir movimiento).
export function Guirnalda() {
  const SEGMENTOS = 8;
  const curva = Array.from({ length: SEGMENTOS }, (_, i) => `Q${i * 100 + 50} 34 ${i * 100 + 100} 6`).join(' ');
  const COLORES_LUZ = ['#FF4D5E', '#FFD54F', '#5CE08A', '#8FD8FF'];
  // Luces en los extremos de cada segmento (y en el centro de los pares, donde no van campanas).
  const luces: { x: number; y: number; color: string; duracion: number; retraso: number }[] = [];
  for (let i = 0; i <= SEGMENTOS; i++) {
    luces.push({ x: i * 100, y: 6, color: COLORES_LUZ[i % 4], duracion: 1.1 + (i % 3) * 0.35, retraso: (i * 0.41) % 1.6 });
  }
  for (let i = 0; i < SEGMENTOS; i += 2) {
    luces.push({ x: i * 100 + 50, y: 20, color: COLORES_LUZ[(i + 2) % 4], duracion: 1.4 + (i % 3) * 0.3, retraso: (i * 0.23) % 1.4 });
  }
  return (
    <div aria-hidden="true" className="pointer-events-none -mt-1 mb-1 overflow-hidden">
      <svg viewBox="0 0 800 42" className="w-full h-auto" preserveAspectRatio="xMidYMid meet">
        <style>{`
          @keyframes guirnalda-campana { from { transform: rotate(-10deg); } to { transform: rotate(10deg); } }
          .guirnalda-campana { animation: guirnalda-campana 1.2s ease-in-out infinite alternate; }
          @keyframes guirnalda-luz { 0%, 100% { opacity: 1; } 45% { opacity: 0.2; } 55% { opacity: 1; } 80% { opacity: 0.35; } }
          .guirnalda-luz { animation: guirnalda-luz infinite ease-in-out; }
          @keyframes guirnalda-halo { 0%, 100% { opacity: 0.55; } 45% { opacity: 0; } 55% { opacity: 0.55; } 80% { opacity: 0.1; } }
          .guirnalda-halo { animation: guirnalda-halo infinite ease-in-out; }
          @media (prefers-reduced-motion: reduce) { .guirnalda-campana, .guirnalda-luz, .guirnalda-halo { animation: none; } }
        `}</style>
        <path d={`M0 6 ${curva}`} fill="none" stroke="#1E5631" strokeWidth="2" />
        {luces.map((l, k) => (
          <g key={`luz-${k}`}>
            <circle className="guirnalda-halo" cx={l.x} cy={l.y} r={9} fill={l.color}
              style={{ animationDuration: `${l.duracion}s`, animationDelay: `${l.retraso}s` }} />
            <circle className="guirnalda-luz" cx={l.x} cy={l.y} r={5} fill={l.color} stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="0.8"
              style={{ animationDuration: `${l.duracion}s`, animationDelay: `${l.retraso}s` }} />
          </g>
        ))}
        {Array.from({ length: SEGMENTOS }, (_, i) => {
          if (i % 2 === 0) return null;
          const x = i * 100 + 50;
          return (
            <g key={`campana-${i}`} className="guirnalda-campana" style={{ transformOrigin: `${x}px 17px`, transformBox: 'view-box' }}>
              <path d={`M${x - 5} 22 Q${x - 5} 17 ${x} 17 Q${x + 5} 17 ${x + 5} 22 L${x + 7} 26 L${x - 7} 26 Z`} fill="#D4AF37" stroke="#8A6A24" strokeWidth="0.6" />
              <circle cx={x} cy={27.5} r={1.6} fill="#7A5A1E" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// Mensaje del muñeco de nieve según el avance real del asesor (se lee desde CSS con attr(data-mensaje)).
export function mensajeNavidad({ nombre, posicion, pct }: { nombre: string; posicion: number; pct: number | null }): string {
  const primer = nombre.trim().split(' ')[0] || 'amig@';
  if (pct === null || pct <= 0) return `¡${primer}, hoy es buen día para tu primera venta! 🎁`;
  if (pct >= 100) return `¡Meta cumplida, ${primer}! Feliz Navidad 🎄`;
  if (posicion === 1) return `¡${primer}, eres la estrella del equipo! 🌟`;
  if (pct >= 80) return `¡Vas muy cerca, ${primer}! Una venta más te acerca ⛄`;
  if (posicion <= 3) return `¡Buen puesto, ${primer}! Sigue así, vas con todo 🔔`;
  return `${primer}, cada venta cuenta. ¡Tú puedes! ⭐`;
}

// Muñeco de nieve que asoma por detrás del borde superior de la tarjeta al pasar el mouse, saluda
// y muestra su mensaje en una nube de pensamiento. Se dibuja en <body> (portal) para quedar sobre las pestañas pegajosas.
export function MuniecoAsomado({ mensaje }: { mensaje: string }) {
  const ancla = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const [encendido, setEncendido] = useState(false);

  useEffect(() => {
    const tarjeta = ancla.current?.closest('.theme-card') as HTMLElement | null;
    if (!tarjeta) return;
    const medir = () => {
      const r = tarjeta.getBoundingClientRect();
      setPos({ top: r.top, right: r.right });
    };
    const entrar = () => {
      medir();
      setEncendido(true);
      window.addEventListener('scroll', medir, true);
      window.addEventListener('resize', medir);
    };
    const salir = () => {
      setEncendido(false);
      window.removeEventListener('scroll', medir, true);
      window.removeEventListener('resize', medir);
    };
    tarjeta.addEventListener('mouseenter', entrar);
    tarjeta.addEventListener('mouseleave', salir);
    tarjeta.addEventListener('focus', entrar);
    tarjeta.addEventListener('blur', salir);
    return () => {
      tarjeta.removeEventListener('mouseenter', entrar);
      tarjeta.removeEventListener('mouseleave', salir);
      tarjeta.removeEventListener('focus', entrar);
      tarjeta.removeEventListener('blur', salir);
      window.removeEventListener('scroll', medir, true);
      window.removeEventListener('resize', medir);
    };
  }, []);

  return (
    <>
      <span ref={ancla} aria-hidden="true" className="hidden" />
      {pos && typeof document !== 'undefined' && createPortal(
        <div
          aria-hidden="true"
          className={`theme-light theme-navidad navidad-asomado-fijo${encendido ? ' is-on' : ''}`}
          style={{ top: pos.top - 132, left: pos.right - 434 }}
        >
          <div className="navidad-asomado-caja">
            <svg className="navidad-asomado-figura" viewBox="0 0 64 64">
          <ellipse cx="32" cy="58" rx="24" ry="5" fill="#FFFFFF" opacity="0.9" />
          <circle cx="32" cy="42" r="16" fill="#F4F8FC" stroke="#C9D6E3" strokeWidth="0.8" />
          <circle cx="32" cy="22" r="11" fill="#FFFFFF" stroke="#C9D6E3" strokeWidth="0.8" />
          <rect x="22" y="6" width="20" height="14" rx="2" fill="#C8102E" />
          <rect x="22" y="13" width="20" height="2.5" fill="#D4AF37" />
          <rect x="16" y="18" width="32" height="4" rx="2" fill="#C8102E" />
          <circle cx="27.5" cy="23" r="1.7" fill="#1B263B" />
          <circle cx="36.5" cy="23" r="1.7" fill="#1B263B" />
          <path d="M31.5 26 L42 28 L31.5 28.5 Z" fill="#E8772E" />
          <rect x="22" y="31" width="20" height="5" rx="2.5" fill="#1E5631" />
          <path d="M36 35 L40 44 L36 44 Z" fill="#1E5631" />
          <circle cx="32" cy="44" r="1.8" fill="#1B263B" />
          <circle cx="32" cy="51" r="1.8" fill="#1B263B" />
          <path d="M20 42 L10 36" stroke="#5B3A22" strokeWidth="2.2" strokeLinecap="round" />
          <g className="navidad-asomado-brazo">
            <path d="M44 42 L54 30" stroke="#5B3A22" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="54" cy="29" r="2.2" fill="#5B3A22" />
          </g>
        </svg>
          </div>
          <div className="navidad-asomado-nube">
            {mensaje}
            <i />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
