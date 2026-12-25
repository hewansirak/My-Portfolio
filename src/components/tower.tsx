const HEIGHT = 200;
/** The windows sit between these two heights, whatever their number. */
const TOP_WINDOW = 53;
const LOW_WINDOW = 160;

/** A window with a round top, standing on `y`. */
const arch = (x: number, y: number, w: number, h: number) =>
  `M${x - w / 2} ${y}v${-(h - w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}z`;

const BODY = 'M13.5 191 L16.5 43 H43.5 L46.5 191 Z';
const ROOF = 'M8.5 34.5 Q24 27 30 6 Q36 27 51.5 34.5 Z';

/** Short lines between the stones, always the same ones. */
const STONES = Array.from({ length: 34 }, (_, i) => {
  const y = 50 + ((i * 47) % 136);
  const x = i % 2 ? 37 + ((i * 7) % 5) : 17.4 + ((i * 5) % 4);
  return `M${x} ${y}h4`;
}).join('');

/** A golden tower with one window for every job. The light stands at the window of the job you are reading. */
export function Tower({ windows, active }: { windows: number; active: number }) {
  const step = windows > 1 ? Math.min((LOW_WINDOW - TOP_WINDOW) / (windows - 1), 22) : 0;
  const size = Math.min(windows > 1 ? step * 0.68 : 10, 10);
  const at = (i: number) => TOP_WINDOW + size + i * step;
  const light = at(active) - size / 2;
  return (
    <div className="tower" aria-hidden="true">
      <span className="climb" style={{ top: `${(light / HEIGHT) * 100}%` }} />
      <svg viewBox={`0 0 60 ${HEIGHT}`} focusable="false">
        <defs>
          <linearGradient id="tower-wall">
            <stop offset="0" stopColor="#e9b75a" />
            <stop offset=".3" stopColor="#fff1cf" />
            <stop offset=".62" stopColor="#f4c873" />
            <stop offset="1" stopColor="#a86c1b" />
          </linearGradient>
          <linearGradient id="tower-roof">
            <stop offset="0" stopColor="#c98a24" />
            <stop offset=".34" stopColor="#ffd98a" />
            <stop offset=".6" stopColor="#d4901c" />
            <stop offset="1" stopColor="#6b4319" />
          </linearGradient>
          <linearGradient id="tower-shade" x2="0" y2="1">
            <stop offset="0" stopColor="#6b4319" stopOpacity=".55" />
            <stop offset="1" stopColor="#6b4319" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={BODY} fill="url(#tower-wall)" />
        <path d="M16.5 43H43.5L43.7 52H16.3Z" fill="url(#tower-shade)" />
        <path d={STONES} stroke="#8a5a24" strokeOpacity=".42" strokeWidth=".45" />
        <path d="M11 191h38v4H11zM8 195h44v4H8z" fill="url(#tower-wall)" />
        <path d="M11 195h38M8 199h44" stroke="#6b4319" strokeOpacity=".5" strokeWidth=".4" />
        <path d={arch(30, 191, 11, 17)} fill="#fff1cf" />
        <path d={arch(30, 191, 8.6, 15.4)} fill="#4a2c12" />
        <path d="M30 175.8V191" stroke="#d4901c" strokeWidth=".4" />
        {/* the walk under the roof, with its battlements */}
        <path
          d="M12.5 43 L10.5 39.5 V33.5 H14.7 V36 H18.5 V33.5 H22.7 V36 H27.9 V33.5 H32.1 V36 H37.3 V33.5 H41.5 V36 H45.3 V33.5 H49.5 V39.5 L47.5 43 Z"
          fill="url(#tower-wall)"
        />
        <path d="M10.5 39.5H49.5" stroke="#6b4319" strokeOpacity=".45" strokeWidth=".4" />
        <path d={ROOF} fill="url(#tower-roof)" />
        <path
          d="M17 30.2 Q30 34 43 30.2 M22.6 25 Q30 27.6 37.4 25 M26.2 19 Q30 20.4 33.8 19"
          fill="none"
          stroke="#6b4319"
          strokeOpacity=".4"
          strokeWidth=".45"
        />
        <path d="M30 7V1" stroke="#8a5a24" strokeWidth=".8" />
        <path d="M30.3 1 Q35 .4 39.5 2.6 Q35 3.8 30.3 4.8Z" fill="#d4901c" />
        {Array.from({ length: windows }, (_, i) => (
          <g key={i} className={i === active ? 'lamp on' : 'lamp'}>
            <path d={arch(30, at(i) + 0.7, size * 0.86, size + 1.3)} fill="#fff6e0" />
            <path className="pane" d={arch(30, at(i), size * 0.66, size)} />
          </g>
        ))}
      </svg>
    </div>
  );
}
