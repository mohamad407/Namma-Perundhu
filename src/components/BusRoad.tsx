/** Phone version of the street: only transforms are animated, so scrolling stays smooth. */
export default function BusRoad() {
  return (
    <div className="bus-road" aria-hidden="true">
      <style>{`
        .bus-road { display: none; }
        @media (max-width: 800px), (pointer: coarse) {
          .bus-road { display: block; position: relative; height: 130px; flex-shrink: 0; overflow: hidden; border-radius: 16px; background: linear-gradient(#bfe0f2, #eef5f0); }
          .bus-road .town { position: absolute; bottom: 30px; left: 0; width: 200%; height: 66px; animation: road-slide 14s linear infinite;
            background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='66'%3E%3Cpath fill='%23d8b48a' d='M8 18h38v48H8z'/%3E%3Cpath fill='%23c9d3cf' d='M104 4h34v62h-34z'/%3E%3Ccircle cx='74' cy='40' r='17' fill='%232f7d46'/%3E%3Cpath stroke='%235b4030' stroke-width='5' d='M74 50v16'/%3E%3Ccircle cx='160' cy='46' r='13' fill='%23478a37'/%3E%3Cpath stroke='%235b4030' stroke-width='4' d='M160 54v12'/%3E%3C/svg%3E") repeat-x; }
          .bus-road .tar { position: absolute; bottom: 0; left: 0; right: 0; height: 30px; background: #2e3134; }
          .bus-road .lane { position: absolute; bottom: 8px; left: 0; width: 200%; height: 3px; animation: road-slide 3s linear infinite;
            background: repeating-linear-gradient(90deg, #f4f0d8 0 24px, transparent 24px 45px); }
          .bus-road svg { position: absolute; bottom: 9px; left: 50%; width: 170px; margin-left: -85px; animation: road-bob .45s ease-in-out infinite alternate; }
          .bus-road .wheel { transform-box: fill-box; transform-origin: center; animation: road-spin .7s linear infinite; }
          @keyframes road-slide { to { transform: translateX(-360px); } }
          @keyframes road-bob { to { transform: translateY(-2px); } }
          @keyframes road-spin { to { transform: rotate(360deg); } }
        }
        @media (prefers-reduced-motion: reduce) { .bus-road * { animation: none !important; } }
      `}</style>
      <div className="town" />
      <div className="tar" />
      <div className="lane" />
      <svg viewBox="0 0 170 80">
        <rect x="4" y="6" width="162" height="58" rx="12" fill="#f4f7f3" />
        <path d="M4 40h162v14a10 10 0 01-10 10H14a10 10 0 01-10-10z" fill="#0d7042" />
        <path d="M4 40h162v4H4z" fill="#b9ef8a" />
        <path d="M14 16h24v20H14zM42 16h24v20H42zM70 16h24v20H70zM98 16h24v20H98zM126 16h16v42h-16zM146 16h16q4 0 4 6v14h-20z" fill="#1c3a33" />
        {[38, 126].map((x) => (
          <g key={x} className="wheel">
            <circle cx={x} cy="64" r="13" fill="#111" />
            <circle cx={x} cy="64" r="6" fill="#cfd5d8" />
            <path d={`M${x - 6} 64h12M${x} 58v12`} stroke="#444" strokeWidth="2" />
          </g>
        ))}
      </svg>
    </div>
  );
}
