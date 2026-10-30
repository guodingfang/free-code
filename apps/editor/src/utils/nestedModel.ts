/** 沿嵌套路径读取值；name 可以是单个键或路径数组，缺失返回 undefined */
export function getValue(formData: any, name: string | (string | number)[]): any {
  const path = Array.isArray(name) ? name : [name];
  return path.reduce((current: any, key) => current?.[key], formData);
}

/** 沿嵌套路径写入值，中间层级不存在时自动创建空对象 */
export function setValue(formData: any, name: string | (string | number)[], value: any): void {
  const path = Array.isArray(name) ? name : [name];
  const keys = [...path];
  const last = keys.pop()!;
  const target = keys.reduce((current, key) => {
    if (!(key in current) || typeof current[key] !== 'object' || current[key] === null) {
      current[key] = {};
    }
    return current[key];
  }, formData);
  target[last] = value;
}

/** name（字符串或数组）→ 点号分隔路径，供 ElFormItem 的 prop 使用 */
export function toPropName(name: string | (string | number)[]): string {
  return Array.isArray(name) ? name.join('.') : name;
}
