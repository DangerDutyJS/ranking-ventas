'use client';

import { useEffect, useRef } from 'react';
import { useEsDeNoche } from '@/lib/dia-noche';

// Fondo de temporada: nieve cayendo (canvas) y Santa en su trineo con renos y campanas cruzando el cielo.
// Va en la capa de fondo (-z-10 dentro del <main> aislado): no toca tarjetas ni eventos. Se apaga con reduced-motion.
export default function NavidadFondo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const deNoche = useEsDeNoche();

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, copos: Copo[] = [], raf = 0;

    type Copo = { x: number; y: number; z: number; r: number; v: number; a: number };
    const nuevo = (inicio: boolean): Copo => {
      const z = Math.random();
      return { x: Math.random() * w, y: inicio ? Math.random() * h : -10, z, r: (0.8 + z * 2.6) * dpr, v: (0.3 + z * 1.1) * dpr, a: Math.random() * Math.PI * 2 };
    };
    const ajustar = () => {
      w = c.width = window.innerWidth * dpr;
      h = c.height = window.innerHeight * dpr;
      copos = Array.from({ length: Math.min(140, Math.round(window.innerWidth / 9)) }, () => nuevo(true));
    };
    const cuadro = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of copos) {
        p.a += 0.01;
        p.x += Math.sin(p.a) * 0.4 * dpr + (p.z - 0.5) * 0.3 * dpr;
        p.y += p.v;
        if (p.y > h + 10) Object.assign(p, nuevo(false));
        ctx.globalAlpha = 0.35 + p.z * 0.55;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
      raf = requestAnimationFrame(cuadro);
    };
    ajustar();
    window.addEventListener('resize', ajustar);
    cuadro();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', ajustar);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-cielo={deNoche ? 'noche' : 'dia'}
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={deNoche ? undefined : { background: 'linear-gradient(180deg, #1D4B7B 0%, #3B6FA2 60%, #6C9BCB 100%)' }}
    >
      {/* Cielo nocturno: estrellas parpadeantes y luna */}
      {deNoche ? (
        <div
          aria-hidden="true"
          className="absolute right-[10%] top-[15%] h-24 w-24 rounded-full bg-[radial-gradient(circle_at_35%_35%,#FFFBEA,#F3E7B8_60%,#D9C98A)] shadow-[0_0_70px_22px_rgba(243,231,184,0.28)]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute right-[10%] top-[12%] h-28 w-28 rounded-full bg-[radial-gradient(circle_at_40%_40%,#FFF8D6,#FFD54F_55%,#F5B93A)] shadow-[0_0_90px_36px_rgba(255,213,79,0.45)]"
        />
      )}
      {!deNoche && (
        <svg aria-hidden="true" viewBox="0 0 400 120" className="navidad-nubes absolute left-0 top-[8%] w-[460px] h-auto opacity-90">
          <path d="M40 90 Q40 62 70 62 Q76 40 104 44 Q122 24 148 40 Q176 36 180 64 Q200 66 196 90 Z" fill="#FFFFFF" />
          <path d="M230 110 Q230 86 256 86 Q266 68 292 74 Q312 62 330 80 Q356 80 356 104 Q356 110 346 110 Z" fill="#FFFFFF" opacity="0.85" />
        </svg>
      )}
      {deNoche && <div className="absolute inset-0 overflow-hidden">
        {Array.from({ length: 70 }, (_, i) => (
          <span
            key={i}
            className="navidad-estrella absolute rounded-full bg-white"
            style={{
              left: `${(i * 37) % 100}%`,
              top: `${(i * 53) % 62}%`,
              width: i % 5 === 0 ? 3 : 2,
              height: i % 5 === 0 ? 3 : 2,
              animationDelay: `${(i % 7) * 0.6}s`,
            }}
          />
        ))}
      </div>}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Trineo de Santa con renos y campanas: cruza el cielo cada 36 s y descansa el resto del ciclo */}
      <div className="navidad-trineo absolute left-0 top-[17vh] w-[360px] max-w-none">
        <svg viewBox="0 0 360 150" className="w-full h-auto overflow-visible drop-shadow-[0_6px_10px_rgba(0,0,0,0.18)]">
          {/* Renos (siluetas en verde pino y marrón, delante del trineo) */}
          {[0, 1, 2].map((i) => {
            const x = 10 + i * 48;
            return (
              <g key={i} className="navidad-reno" style={{ animationDelay: `${i * 0.12}s` }}>
                {/* cuerpo y cuello */}
                <ellipse cx={x + 22} cy={92} rx={22} ry={11} fill="#5B3A22" />
                <path d={`M${x + 36} 86 L${x + 46} 66 L${x + 52} 64 L${x + 46} 80 Z`} fill="#5B3A22" />
                {/* cabeza */}
                <ellipse cx={x + 50} cy={62} rx={7} ry={6} fill="#5B3A22" />
                <circle cx={x + 55} cy={60} r={2} fill="#B42318" />
                {/* astas */}
                <path d={`M${x + 47} 56 L${x + 42} 42 M${x + 47} 56 L${x + 52} 40 M${x + 42} 44 L${x + 36} 40 M${x + 52} 40 L${x + 58} 36`} stroke="#5B3A22" strokeWidth={2.2} strokeLinecap="round" fill="none" />
                {/* patas */}
                <path d={`M${x + 10} 100 L${x + 8} 122 M${x + 18} 100 L${x + 18} 124 M${x + 30} 100 L${x + 32} 122 M${x + 38} 100 L${x + 40} 124`} stroke="#5B3A22" strokeWidth={2.4} strokeLinecap="round" />
                {/* campana colgada del arnés */}
                <g className="navidad-campana" style={{ transformOrigin: `${x + 22}px 100px`, animationDelay: `${i * 0.2}s` }}>
                  <path d={`M${x + 22} 98 L${x + 22} 104`} stroke="#C79F4B" strokeWidth={1.4} />
                  <path d={`M${x + 18} 104 Q${x + 22} 98 ${x + 26} 104 L${x + 27} 108 L${x + 17} 108 Z`} fill="#E9C46A" />
                  <circle cx={x + 22} cy={109} r={1.6} fill="#7A5A1E" />
                </g>
              </g>
            );
          })}

          {/* Trineo con Santa */}
          <g transform="translate(160,0)">
            <path d="M0 96 Q80 124 170 96 L168 110 Q80 136 2 110 Z" fill="#B42318" />
            <path d="M0 112 Q82 140 168 112" stroke="#C79F4B" strokeWidth={3} fill="none" />
            {/* Santa */}
            <circle cx={60} cy={60} r={18} fill="#FFFFFF" />
            <path d="M42 56 Q60 22 80 54 L78 60 Q60 40 44 60 Z" fill="#B42318" />
            <circle cx={60} cy={28} r={5} fill="#FFFFFF" />
            <path d="M42 56 Q60 66 78 54 Q74 74 60 76 Q46 74 42 56 Z" fill="#FFFFFF" />
            <circle cx={54} cy={58} r={1.8} fill="#1F2A24" />
            <circle cx={66} cy={58} r={1.8} fill="#1F2A24" />
            <path d="M52 70 Q60 74 68 70" stroke="#1F2A24" strokeWidth={1.2} fill="none" />
            <path d="M28 76 Q60 96 92 76 L88 96 Q60 104 32 96 Z" fill="#B42318" />
            {/* Campanas del trineo */}
            <g className="navidad-campana" style={{ transformOrigin: '150px 92px' }}>
              <path d="M150 88 L150 94" stroke="#C79F4B" strokeWidth={1.4} />
              <path d="M146 94 Q150 88 154 94 L155 98 L145 98 Z" fill="#E9C46A" />
              <circle cx={150} cy={99} r={1.6} fill="#7A5A1E" />
            </g>
          </g>
        </svg>
      </div>

      {/* Esquinas: árbol con regalos (abajo a la izquierda) y muñeco de nieve (abajo a la derecha). Solo en pantallas medianas o grandes. */}
      <div className="absolute bottom-3 left-16 hidden sm:flex items-end gap-2">
        <svg viewBox="0 0 100 130" className="w-[150px] h-auto drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]" aria-hidden="true">
          <rect x="42" y="80" width="16" height="46" fill="#5B3A22" />
          <polygon points="50,14 78,50 62,50 88,84 12,84 38,50 22,50" fill="#1E5631" />
          <polygon points="50,28 72,58 28,58" fill="#17472A" opacity="0.6" />
          <g transform="translate(50 6) scale(0.42) translate(-12 -12)">
            <polygon points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6" fill="#D4AF37" stroke="#8A6A24" strokeWidth="0.8" strokeLinejoin="round" />
          </g>
          <circle className="navidad-estrella" cx="38" cy="60" r="3.5" fill="#C8102E" />
          <circle className="navidad-estrella" cx="64" cy="68" r="3.5" fill="#D4AF37" style={{ animationDelay: '1s' }} />
          <circle className="navidad-estrella" cx="30" cy="76" r="3.5" fill="#C0C0C0" style={{ animationDelay: '2s' }} />
          <circle className="navidad-estrella" cx="70" cy="76" r="3.5" fill="#C8102E" style={{ animationDelay: '0.5s' }} />
          <circle className="navidad-estrella" cx="50" cy="94" r="3.5" fill="#D4AF37" style={{ animationDelay: '1.5s' }} />
        </svg>
        <svg viewBox="0 0 90 50" className="w-[70px] h-auto -ml-12 mb-0 drop-shadow-[0_4px_6px_rgba(0,0,0,0.35)]" aria-hidden="true">
          <rect x="2" y="22" width="36" height="26" fill="#C8102E" />
          <rect x="18" y="22" width="4" height="26" fill="#D4AF37" />
          <rect x="2" y="32" width="36" height="4" fill="#D4AF37" />
          <rect x="44" y="32" width="30" height="16" fill="#D4AF37" />
          <rect x="57" y="32" width="4" height="16" fill="#C8102E" />
        </svg>
      </div>
      <svg viewBox="0 0 80 130" className="navidad-muneco absolute bottom-3 right-4 hidden sm:block w-[140px] h-auto drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]" aria-hidden="true">
        <ellipse cx="40" cy="122" rx="36" ry="8" fill="#FFFFFF" opacity="0.9" />
        <circle cx="40" cy="96" r="22" fill="#F4F8FC" stroke="#C9D6E3" strokeWidth="0.8" />
        <circle cx="40" cy="64" r="16" fill="#F4F8FC" stroke="#C9D6E3" strokeWidth="0.8" />
        <circle cx="40" cy="38" r="13" fill="#FFFFFF" stroke="#C9D6E3" strokeWidth="0.8" />
        <g className="navidad-sombrero" style={{ transformOrigin: '40px 20px', transformBox: 'view-box' }}>
          <rect x="30" y="4" width="20" height="18" rx="2" fill="#1B263B" />
          <rect x="30" y="17" width="20" height="3" fill="#C8102E" />
          <rect x="22" y="20" width="36" height="4" rx="2" fill="#1B263B" />
        </g>
        <g className="navidad-parpadeo" style={{ transformOrigin: '40px 36px', transformBox: 'view-box' }}>
          <circle cx="35" cy="36" r="2" fill="#1B263B" />
          <circle cx="45" cy="36" r="2" fill="#1B263B" />
        </g>
        <path d="M39 41 L52 45 L39 45 Z" fill="#E8772E" />
        <circle cx="34" cy="48" r="1" fill="#1B263B" />
        <circle cx="38" cy="50" r="1" fill="#1B263B" />
        <circle cx="42" cy="50" r="1" fill="#1B263B" />
        <circle cx="46" cy="48" r="1" fill="#1B263B" />
        <rect x="26" y="50" width="28" height="6" rx="3" fill="#C8102E" />
        <path d="M46 54 L52 70 L46 70 Z" fill="#C8102E" />
        <circle cx="40" cy="74" r="2" fill="#1B263B" />
        <circle cx="40" cy="86" r="2" fill="#1B263B" />
        <path d="M20 66 L6 56" stroke="#5B3A22" strokeWidth="2.5" strokeLinecap="round" />
        <g className="navidad-brazo" style={{ transformOrigin: '60px 66px', transformBox: 'view-box' }}>
          <path d="M60 66 L74 54" stroke="#5B3A22" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="74" cy="54" r="2.2" fill="#5B3A22" />
        </g>
      </svg>

      <style>{`
        .navidad-trineo { animation: navidad-cruce 36s linear infinite; will-change: transform; }
        @keyframes navidad-cruce {
          0% { transform: translate3d(-420px, 0, 0); }
          12% { transform: translate3d(calc(100vw + 40px), 0, 0); }
          100% { transform: translate3d(calc(100vw + 40px), 0, 0); }
        }
        .navidad-reno { animation: navidad-trote .5s ease-in-out infinite alternate; }
        @keyframes navidad-trote { from { transform: translateY(0); } to { transform: translateY(-2px); } }
        .navidad-campana { animation: navidad-campana 1.1s ease-in-out infinite alternate; }
        @keyframes navidad-campana { from { transform: rotate(-9deg); } to { transform: rotate(9deg); } }
        .navidad-estrella { animation: navidad-brillo 3.4s ease-in-out infinite; }
        @keyframes navidad-brillo { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .navidad-trineo, .navidad-estrella, .navidad-muneco, .navidad-brazo, .navidad-parpadeo, .navidad-sombrero, .navidad-nubes { animation: none; } .navidad-trineo { display: none; } }
        .navidad-brazo { animation: navidad-saludo 3.6s ease-in-out infinite; }
        @keyframes navidad-saludo { 0%, 55%, 100% { transform: rotate(0deg); } 15% { transform: rotate(-30deg); } 30% { transform: rotate(6deg); } 45% { transform: rotate(-30deg); } }
        .navidad-parpadeo { animation: navidad-parpadeo 4.2s infinite; }
        @keyframes navidad-parpadeo { 0%, 90%, 100% { transform: scaleY(1); } 94% { transform: scaleY(0.1); } }
        .navidad-sombrero { animation: navidad-sombrero 2.4s ease-in-out infinite alternate; }
        @keyframes navidad-sombrero { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }
        .navidad-nubes { animation: navidad-nubes 60s linear infinite alternate; }
        @keyframes navidad-nubes { from { transform: translate3d(-60px, 0, 0); } to { transform: translate3d(calc(100vw - 380px), 0, 0); } }
        .navidad-muneco { transform-origin: 50% 100%; animation: navidad-balanceo 4s ease-in-out infinite alternate; }
        @keyframes navidad-balanceo { from { transform: rotate(-1.5deg); } to { transform: rotate(1.5deg); } }
      `}</style>
    </div>
  );
}
