/** 긴 Tailwind 클래스를 역할별 줄로 나눠 쓰고 이어 붙인다. 거짓 값은 건너뛴다. */
export const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(' ');
