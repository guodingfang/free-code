import parse from 'style-to-object';

/**
 * 解析CSS样式
 */
export const parseStyle = (inputCss: string) => {
  const cssObject: { [key: string]: string } = {};
  if (inputCss) {
    try {
      inputCss = inputCss
        .replace(/\/\*.*\*\//, '')
        .replace(/(\.?\w+{)/, '')
        .replace('}', '');
      parse(inputCss, (name, value) => {
        cssObject[name.replace(/-\w/, (item) => item.toUpperCase().replace('-', ''))] = value;
      });
    } catch {
      return;
    }
  }
  return cssObject;
};
