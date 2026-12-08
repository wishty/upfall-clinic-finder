import { cn } from '@/lib/cn';
import { splitName } from '@/lib/specialty';

/** 병원 이름은 작게, 지점 이름은 크게. 읽히는 글자는 원래 이름 그대로다(JSON-LD와 같음). */
export function BranchName({ name, brandClassName }: { name: string; brandClassName?: string }) {
  const { brand, branch } = splitName(name);
  return (
    <>
      {brand && (
        <span className={cn('block font-medium text-quiet', brandClassName)}>{brand} </span>
      )}
      {branch}
    </>
  );
}
