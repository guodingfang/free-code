/** 属性 Schema 的 name 是相对 config.props 的路径：单个键或嵌套路径数组 */
export type FieldPath = string | (string | number)[];

/** 沿嵌套路径读取值；缺失返回 undefined */
export function getValue(formData: any, name: FieldPath): any {
  const path = Array.isArray(name) ? name : [name];
  return path.reduce((current: any, key) => current?.[key], formData);
}

/** 沿嵌套路径写入值，中间层级不存在时自动创建空对象 */
export function setValue(formData: any, name: FieldPath, value: any): void {
  const path = Array.isArray(name) ? name : [name];
  const keys = [...path];
  const last = keys.pop()!;
  const target = keys.reduce((current: any, key) => {
    if (!(key in current) || typeof current[key] !== 'object' || current[key] === null) {
      current[key] = {};
    }
    return current[key];
  }, formData);
  target[last] = value;
}

/** name（字符串或数组）→ 点号分隔路径，用于表格里展示「写在 config.props 的哪一层」 */
export function toPropPath(name: FieldPath | undefined): string {
  if (name === undefined) return '';
  return Array.isArray(name) ? name.join('.') : name;
}

/** config 是纯数据（JSON），深拷贝用于预览与重置 */
export function cloneConfig<T>(value: T): T {
  return JSON.parse(JSON.stringify(value ?? {}));
}
