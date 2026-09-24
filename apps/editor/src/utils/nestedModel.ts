/**
 * 沿嵌套路径读取值
 *
 * @example
 * getValue(formData, 'vertical')                    // → formData.vertical
 * getValue(formData, ['formItem', 'label'])          // → formData.formItem.label
 */
export function getValue(formData: any, name: string | (string | number)[]): any {
  const path = Array.isArray(name) ? name : [name];
  return path.reduce((current: any, key) => current?.[key], formData);
}

/**
 * 沿嵌套路径写入值，中间层级不存在时自动创建空对象
 *
 * @example
 * setValue(formData, 'vertical', false)              // → formData.vertical = false
 * setValue(formData, ['formItem', 'label'], '名称')   // → formData.formItem.label = '名称'
 */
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

/**
 * 将 name（字符串或数组）转换为点号分隔的字符串路径
 * 用于 ElFormItem 的 prop 属性（Element Plus 表单验证支持点号路径）
 *
 * @example
 * toPropName('vertical')          // → 'vertical'
 * toPropName(['formItem', 'label']) // → 'formItem.label'
 */
export function toPropName(name: string | (string | number)[]): string {
  return Array.isArray(name) ? name.join('.') : name;
}
