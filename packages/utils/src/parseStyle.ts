import parse from 'style-to-object';

/** 解析 CSS 文本为样式对象；接受整段选择器、花括号块或裸声明。 */
export const parseStyle = (inputCss: string) => {
  const cssObject: { [key: string]: string } = {};
  if (inputCss) {
    try {
      const cleaned = inputCss
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/[^{]*\{/g, '')
        .replace(/\}/g, '');
      parse(cleaned, (name, value) => {
        cssObject[name.replace(/-(.)/g, (_, char) => char.toUpperCase())] = value;
      });
    } catch {
      return;
    }
  }
  return cssObject;
};
