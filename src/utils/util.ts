import components from '@/config/components';
import parse from 'style-to-object';

/**
 * 生成组件ID
 * @param name 组件类型名称
 * @returns 新名称
 */
export const createId = (name: string, len: number = 10) => {
  return (
    name +
    '_' +
    Number(Math.random().toString().substring(2, 12) + Date.now())
      .toString(36)
      .slice(0, len)
  );
};

/**
 * 递归获取元素的相对位置(相对于pageWrapper)
 */

export function getBoundingClientRect(element: any) {
  if (!element) return {};
  let offsetTop = 0;
  let offsetLeft = 0;
  const { width, height } = element.getBoundingClientRect();
  while (element) {
    // 如果是顶级元素，则直接跳出循环
    if (element.id === 'editor') {
      // offsetTop -= element.offsetTop;
      break;
    }
    offsetTop += element.offsetTop;
    offsetLeft += element.offsetLeft;
    element = element.offsetParent;
  }

  return {
    width,
    height,
    top: offsetTop,
    left: offsetLeft,
  };
}

/**
 * 判断组件是否允许添加
 * 主要判断表单组件只能添加到Form或者SearhForm中
 */
export const checkComponentType = (type: string, parentType?: string) => {
  if (!parentType) {
    const childFormList = components.find((item) => item.type === 'form')?.data.map((item) => item.type);
    if (childFormList?.includes(type) || type === 'EditTable') {
      return false;
    }
    return true;
  } else {
    const childFormList = components.find((item) => item.type === 'form')?.data.map((item) => item.type);
    if (childFormList?.includes(type)) {
      if (parentType === 'Form' || parentType === 'SearchForm') return true;
      return false;
    }
  }
  return true;
};

/**
 * 解析CSS样式
 */
export const parseStyle = (inputCss: string) => {
  const cssObject: { [key: string]: string } = {};
  // 如果CSS发生变化，需要把文本转换为Object对象
  if (inputCss) {
    try {
      // 删除注释、删除.mars{}，只保留中间部分
      inputCss = inputCss
        .replace(/\/\*.*\*\//, '')
        .replace(/(\.?\w+{)/, '')
        .replace('}', '');
      parse(inputCss, (name, value) => {
        // 把中划线语法替换为驼峰
        cssObject[name.replace(/-\w/, (item) => item.toUpperCase().replace('-', ''))] = value;
      });
    } catch (error) {
      // 如果报错，说明CSS没写完，不能生成对应object，此时直接返回，不需要保存
      return;
    }
  }
  return cssObject;
};
