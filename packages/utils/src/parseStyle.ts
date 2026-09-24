import parse from 'style-to-object';

/**
 * 解析CSS样式
 * 支持格式：
 *   .freeCode { background: #ff0; }
 *   { background: #ff0; }
 *   background: #ff0;
 */
export const parseStyle = (inputCss: string) => {
  const cssObject: { [key: string]: string } = {};
  if (inputCss) {
    try {
      const cleaned = inputCss
        .replace(/\/\*[\s\S]*?\*\//g, '') // 去除块注释
        .replace(/[^{]*\{/g, '')            // 去除选择器及 {（如 .freeCode {、{）
        .replace(/\}/g, '');               // 去除所有 }
      parse(cleaned, (name, value) => {
        cssObject[name.replace(/-(.)/g, (_, char) => char.toUpperCase())] = value;
      });
    } catch {
      return;
    }
  }
  return cssObject;
};
