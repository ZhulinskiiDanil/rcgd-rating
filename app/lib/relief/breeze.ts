// Brief automatic impressions, with a pause between gestures. All coordinates
// are viewport relative; the lifetime is measured in seconds, not frames.
const neva = [
  [0.027, 0.087, 0.33, 0.23],
  [0.28, 0.8, 0.05, 0.67],
  [0.92, 0.1, 0.76, 0.22],
  [0.42, 0.78, 0.62, 0.85],
  [0.089, 0.48, 0.32, 0.64],
] as const;
const sails = [
  [0.15, 0.053, 0.074, 0.39],
  [0.93, 0.155, 0.75, 0.22],
  [0.068, 0.2, 0.26, 0.41],
  [0.86, 0.34, 0.98, 0.17],
] as const;
const walks = [
  [0.38, 0.26, 0.56, 0.47],
  [0.21, 0.38, 0.35, 0.64],
  [0.83, 0.24, 0.71, 0.13],
  [0.54, 0.48, 0.46, 0.32],
  [0.29, 0.89, 0.16, 0.68],
] as const;
export function breeze() {
  const output = new Float32Array(9);
  let next = 0,
    turn = 0;
  let paths: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    start: number;
    duration: number;
    curl: number;
  }[] = [];
  return {
    reset() {
      turn = 0;
      next = 0;
      paths = [];
    },
    sample(
      time: number,
      aspect: number,
      festival: boolean,
      opening: boolean,
      awake: boolean,
    ) {
      output.fill(0);
      if (!awake) {
        next = time + 1.25;
        paths = [];
        return output;
      }
      if (time >= next) {
        const points =
          opening && aspect > 1 ? (festival ? sails : neva) : walks;
        const path =
          points[turn === 0 ? 0 : Math.floor(Math.random() * points.length)]!;
        const count =
          turn === 0
            ? 1
            : Math.random() > 0.8
              ? 3
              : Math.random() > 0.65
                ? 2
                : 1;
        paths = Array.from({ length: count }, (_, i) => ({
          x: path[0] + i * 0.091,
          y: path[1] - i * 0.04,
          dx: path[2] - path[0] + i * 0.027,
          dy: path[3] - path[1] + i * 0.031,
          start: time + 0.12 * i,
          duration: 0.73 + Math.random() * 0.32,
          curl: (Math.random() - 0.5) * 0.11,
        }));
        next = time + 1.78 + Math.random() * 1.7;
        turn++;
      }
      paths.forEach(({ x, y, dx, dy, start, duration, curl }, i) => {
        const t = (time - start) / duration;
        if (t <= 0 || t >= 1) return;
        const ease = t * t * (3 - 2 * t);
        output[3 * i] = x + dx * ease + curl * Math.sin(t * 6.28);
        output[3 * i + 1] = y + dy * ease + curl * Math.sin(t * 3.14);
        output[3 * i + 2] = Math.sin(t * Math.PI) * 1.76;
      });
      return output;
    },
  };
}
