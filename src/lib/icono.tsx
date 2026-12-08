// Dibujo del ícono de main: fondo casi negro y el anillo ámbar del inicio.
// Lo usan icon.tsx (navegador y Android) y apple-icon.tsx (iPhone).
export function IconoMain({ lado }: { lado: number }) {
  const r = lado * 0.3;
  const c = lado / 2;
  const largo = 2 * Math.PI * r;
  const grosor = Math.max(2, lado * 0.045);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0c0c0d",
      }}
    >
      <svg width={lado} height={lado} viewBox={`0 0 ${lado} ${lado}`}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(237,233,225,0.16)" strokeWidth={grosor} />
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="#e2a24b"
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeDasharray={`${largo * 0.62} ${largo}`}
          transform={`rotate(-90 ${c} ${c})`}
        />
        <circle cx={c} cy={c} r={lado * 0.045} fill="#ede9e1" />
      </svg>
    </div>
  );
}
