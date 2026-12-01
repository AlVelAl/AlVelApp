const CLOUD = [
  "......#####.........",
  "....##hhhhh##.......",
  "...#hhhhhhhhh#.###..",
  "..#hhhhhhhhhhh#hhh#.",
  ".#hhhhhhhhhhhhhhhhh#",
  "#hhhhhhhhhhhhhhhhhh#",
  "#hhhhhhhhhhhhhhhhhd#",
  "#dhhhhhhhhhhhhhhhdd#",
  ".#dddhhhhhhhhhdddd#.",
  "..################..",
];

export function Cloud({ width, className, style }: { width: number; className?: string; style?: React.CSSProperties }) {
  const w = CLOUD[0].length;
  const h = CLOUD.length;
  const rects: React.ReactNode[] = [];
  CLOUD.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const fill = ch === "#" ? "#9FB7C9" : ch === "h" ? "#FFFFFF" : ch === "d" ? "#DCE8F0" : null;
      if (fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={fill} />);
    }
  });
  return (
    <svg
      width={width}
      height={(width * h) / w}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden
      className={className}
      style={style}
    >
      {rects}
    </svg>
  );
}
