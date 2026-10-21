/** 可传给 cn 的类名值 */
export type ClassValue = string | number | false | null | undefined;

/**
 * 合并 Tailwind 类名。
 *
 * 只做「过滤假值 + 空格连接」，不做冲突消解：
 * editor 里的 Tailwind 类名以静态字面量为主，条件分支写在调用处，
 * 同一个属性出现两个 utility 的情况应当由写代码时避免，而不是运行时猜。
 *
 * 如果后续需要「后写覆盖先写」的语义（组件 variant / 外部覆盖），
 * 再引入 tailwind-merge，把这个实现换掉即可，调用点不用动。
 *
 * 注意：Tailwind v4 靠扫描源码里的完整字面量生成 CSS，**不要**用拼接
 * （`text-${color}`）构造类名，否则对应 utility 不会被生成。
 */
export function cn(...values: ClassValue[]): string {
  return values.filter((value): value is string | number => value !== false && value != null && value !== '').join(' ');
}
