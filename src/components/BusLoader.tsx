/** A small bus driving on a road, used wherever the app is waiting. */
export default function BusLoader({ label }: { label: string }) {
  return (
    <span role="status" className="bus-loader">
      <style>{`
        .bus-loader { display: flex; width: 100%; flex-direction: column; align-items: center; gap: 6px; padding: 6px; }
        .bus-loader svg { width: 88px; height: 46px; }
        .bus-loader .body { animation: bus-bob .5s ease-in-out infinite alternate; }
        .bus-loader .wheel { animation: bus-spin .7s linear infinite; transform-box: fill-box; transform-origin: center; }
        .bus-loader .road { animation: bus-road .6s linear infinite; }
        @keyframes bus-bob { to { transform: translateY(-2px); } }
        @keyframes bus-spin { to { transform: rotate(360deg); } }
        @keyframes bus-road { to { stroke-dashoffset: -20; } }
        @media (prefers-reduced-motion: reduce) { .bus-loader * { animation: none !important; } }
      `}</style>
      <svg viewBox="0 0 88 46" aria-hidden="true">
        <g className="body">
          <rect x="8" y="4" width="70" height="30" rx="7" fill="#175c36" />
          <path d="M14 10h12v10H14zM30 10h12v10H30zM46 10h12v10H46zM62 10h11v14H62z" fill="#dcefe2" />
          <rect x="8" y="25" width="54" height="3" fill="#b9ef8a" />
        </g>
        {[22, 62].map((x) => (
          <g key={x} className="wheel">
            <circle cx={x} cy="34" r="7" fill="#111" />
            <path d={`M${x - 4} 34h8M${x} 30v8`} stroke="#ddd" strokeWidth="1.5" />
          </g>
        ))}
        <path className="road" d="M0 44h88" stroke="#2f8c55" strokeWidth="2" strokeDasharray="12 8" />
      </svg>
      <span>{label}</span>
    </span>
  );
}
