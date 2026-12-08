// 한 줄 100칸 검사. Biome가 쪼개지 못하는 문자열·주석·클래스까지 잡는다(한글 등 넓은 글자는 2칸).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const LIMIT = 100;
const WIDE_RANGES = [
  [0x1100, 0x115f], // 한글 자모
  [0x2e80, 0xa4cf], // CJK 부호·한자·가나
  [0xac00, 0xd7a3], // 한글 음절
  [0xf900, 0xfaff], // CJK 호환 한자
  [0xfe30, 0xfe4f], // CJK 호환 부호
  [0xff00, 0xff60], // 전각 문자
  [0xffe0, 0xffe6], // 전각 기호
];
const isWide = ch => {
  const cp = ch.codePointAt(0);
  return WIDE_RANGES.some(([from, to]) => cp >= from && cp <= to);
};
const width = line => [...line].reduce((w, ch) => w + (isWide(ch) ? 2 : 1), 0);

const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
});
const files = tracked
  .split('\n')
  .filter(f => /\.(ts|tsx|mts|mjs)$/.test(f) && !f.endsWith('next-env.d.ts'));

const over = files.flatMap(f =>
  readFileSync(f, 'utf8')
    .split('\n')
    .map((line, i) => ({ f, n: i + 1, w: width(line) }))
    .filter(({ w }) => w > LIMIT)
);

for (const { f, n, w } of over) console.error(`${f}:${n} ${w}칸 (최대 ${LIMIT})`);
if (over.length) {
  console.error('긴 클래스는 cn()으로 역할별 줄을 나누고, 긴 문장은 배열 join이나 상수로 나눈다.');
  process.exit(1);
}
