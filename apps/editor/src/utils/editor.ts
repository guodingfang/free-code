import components from '@/config/components';

/**
 * 判断组件是否允许添加
 * 主要判断表单组件只能添加到Form或者SearchForm中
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
 * 递归获取元素的相对位置(相对于pageWrapper)
 */
export function getBoundingClientRect(element: any) {
  if (!element) return {};
  let offsetTop = 0;
  let offsetLeft = 0;
  const { width, height } = element.getBoundingClientRect();
  while (element) {
    if (element.id === 'editor') {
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
