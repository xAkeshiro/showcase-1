/** A working Code 39 barcode, drawn on the server. Scan it: it reads the text. */
const C39: Record<string, string> = {
  A: '100001001', B: '001001001', C: '101001000', D: '000011001', E: '100011000', F: '001011000',
  G: '000001101', H: '100001100', I: '001001100', J: '000011100', K: '100000011', L: '001000011',
  M: '101000010', N: '000010011', O: '100010010', P: '001010010', Q: '000000111', R: '100000110',
  S: '001000110', T: '000010110', U: '110000001', V: '011000001', W: '111000000', X: '010010001',
  Y: '110010000', Z: '011010000', '-': '010000101', '.': '110000100', ' ': '011000100', '*': '010010100',
};

export function Barcode({ text, className }: { text: string; className?: string }) {
  let x = 0;
  let d = '';
  for (const ch of `*${text}*`) {
    const code = C39[ch];
    for (let i = 0; i < 9; i++) {
      const w = code[i] === '1' ? 3 : 1;
      if (i % 2 === 0) d += `M${x} 0h${w}v10h-${w}z`;
      x += w;
    }
    x += 1;
  }
  return (
    <svg
      className={className}
      viewBox={`0 0 ${x - 1} 10`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Barcode reading ${text}`}
    >
      <path d={d} fill="currentColor" />
    </svg>
  );
}
