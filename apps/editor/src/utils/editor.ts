import components from '@/config/components';

/**
 * 表单组件只能加到 Form / SearchForm 中。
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
 * 取相对 pageWrapper 的位置；必须用 offset*，getBoundingClientRect 受画布 transform 缩放影响。
 */
export function getBoundingClientRect(element: any) {
  if (!element) return {};
  let offsetTop = 0;
  let offsetLeft = 0;
  const width = element.offsetWidth ?? 0;
  const height = element.offsetHeight ?? 0;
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
