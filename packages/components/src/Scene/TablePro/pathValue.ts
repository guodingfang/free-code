/**
 * 列按路径取值。
 *
 * 结算报表的月结算单是**全动态表**：表头来自接口的 `titleMap`，行值放在
 * `chargeMap["01_电量清分(小计)"][0]` 这种嵌套结构里，键还带编号前缀与括号。
 * 列上只配 `field` 取不到这些值，所以补一条 `path`（数组形式，
 * 避免中文键/括号在点号语法里产生歧义）。
 *
 * 路径用数组而不是字符串：`['chargeMap', '01_电量清分(小计)', 0]`
 * —— 键名里的 `.` `(` `)` `_` 不需要转义，脚本里也好拼。
 */

export type ValuePath = Array<string | number>;

/** 路径为空或无法解析时返回 undefined，由调用方决定回落原值 */
export function readPathValue(source: unknown, path: ValuePath | null | undefined): unknown {
  if (!Array.isArray(path) || !path.length) return undefined;
  let current: any = source;
  for (const key of path) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = current[key as any];
  }
  return current;
}

/** 是否为可用的取值路径（脚本生成列时可能给出标量，这里统一兜住） */
export function isValuePath(value: unknown): value is ValuePath {
  if (!Array.isArray(value) || !value.length) return false;
  return value.every((segment) => typeof segment === 'string' || typeof segment === 'number');
}

/**
 * 解析编辑器里手填的路径：支持 JSON 数组与点号/方括号混写。
 *
 * 主要给脚本和手填用；带括号或中文的键走 JSON 数组最稳。
 */
export function parseValuePath(input: unknown): ValuePath {
  if (isValuePath(input)) return input;
  const text = String(input ?? '').trim();
  if (!text) return [];
  // 以 [ / { 开头视为想写 JSON：解析失败就是空路径，不能当成字面量键
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      return isValuePath(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  // 点号分隔：数字段转成下标，其余按字面量
  return text
    .split('.')
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => (/^\d+$/.test(segment) ? Number(segment) : segment));
}

/** 路径转可读文本，供编辑器回显 */
export function formatValuePath(path: ValuePath | null | undefined): string {
  if (!isValuePath(path)) return '';
  const needsJson = path.some((segment) => typeof segment === 'string' && /[.[\]()\s]/.test(segment));
  return needsJson ? JSON.stringify(path) : path.join('.');
}
