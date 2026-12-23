const STROKE = {
  fill: "none" as const,
  stroke: "#e3c98f",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function CityArt({ code, tall }: { code: string; tall?: boolean }) {
  return (
    <svg
      className="city-art"
      viewBox="0 0 120 72"
      aria-hidden="true"
      strokeWidth={tall ? 1 : 1.4}
      {...STROKE}
    >
      {mark(code)}
    </svg>
  );
}

function mark(code: string) {
  switch (code) {
    case "paris":
      return <path d="M36 70q18-22 21-68h6q3 46 21 68M44 56q16-16 32 0M47 46h26M53 28h14M8 70h104" />;
    case "london":
      return (
        <>
          <path d="M50 70V22h20v48M46 22h28M50 22l10-20 10 20M50 42h20M16 70V52h34M70 56h34v14M8 70h104" />
          <circle cx="60" cy="32" r="6" />
        </>
      );
    case "dubai":
      return <path d="M48 70V44h6V24h4V0M72 70V36h-6V20h-4V0M58 24h4M54 44h12M10 70V54h16v16M94 70V48h16v22M4 70h112" />;
    case "tokyo":
      return <path d="M60 0v10M42 18q18-2 18-8q0 6 18 8zM36 36q24-3 24-10q0 7 24 10zM30 54q30-3 30-11q0 8 30 11zM50 18v12M70 18v12M46 36v12M74 36v12M42 54v16M78 54v16M14 70h92" />;
    case "mumbai":
      return <path d="M14 70V26h92v44M14 26V16q6-10 12 0v10M94 26V16q6-10 12 0v10M44 70V46q16-26 32 0v24M26 70V50q5-10 10 0v20M84 70V50q5-10 10 0v20M44 26q16-20 32 0M60 16V8M6 70h108" />;
    case "new-york":
      return <path d="M50 70V30h4V20h4V12h2V0v12h2v8h4v10h4v40M56 36v28M64 36v28M12 70V42h20v28M32 70V52h18M70 70V46h16v24M90 70V36h18v34M4 70h112" />;
    case "monte-carlo":
      return (
        <>
          <path d="M4 68h112M10 68V38h100v30M20 38V18q8-14 16 0v20M84 38V18q8-14 16 0v20M28 8V2M92 8V2M36 38V28q24-22 48 0v10M60 17V9" />
          <path d="M16 68V52q5-8 10 0v16M38 68V52q5-8 10 0v16M54 68V48q6-10 12 0v20M72 68V52q5-8 10 0v16M94 68V52q5-8 10 0v16M10 44h100" />
        </>
      );
    case "las-vegas":
      return (
        <>
          <path d="M60 4l3 7h7l-6 5 2 7-6-4-6 4 2-7-6-5h7zM20 36q40-20 80 0l-10 18q-30 10-60 0zM50 56v14M70 56v14M32 70h56" />
          <text x="60" y="40" textAnchor="middle" fontSize="7" fill="#e3c98f" stroke="none" fontFamily="Inter, sans-serif">
            WELCOME TO
          </text>
          <text x="60" y="51" textAnchor="middle" fontSize="10" fill="#e3c98f" stroke="none" fontFamily="Inter, sans-serif">
            LAS VEGAS
          </text>
        </>
      );
    case "singapore":
      return (
        <>
          <path d="M2 68h116M22 68l4-50h12l2 50M52 68l3-50h12l1 50M82 68l2-50h12l4 50M16 18q44-12 94-4l-6 6H20z" />
          <path d="M26 32h13M25 46h14M54 32h13M53 46h15M83 32h14M82 46h16" />
        </>
      );
    case "macau":
      return (
        <>
          <path d="M6 68h108M14 68l6-6h80l6 6M26 62V42h68v20M34 42V26h52v16M44 26V15h32v11M44 15l16-12 16 12M60 3V0" />
          <path d="M34 62V50q5-7 10 0v12M54 62V48q6-9 12 0v14M76 62V50q5-7 10 0v12M46 38v-8M60 38v-8M74 38v-8" />
        </>
      );
    default:
      return null;
  }
}
