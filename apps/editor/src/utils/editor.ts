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
 *
 * 四个值都取布局单位（offsetWidth/offsetHeight/offsetTop/offsetLeft）：
 * 画布缩放靠外层 transform 实现，getBoundingClientRect 给的是缩放后的视觉尺寸，
 * 混进这里会让选中框「尺寸按缩放走、位置按布局走」，非 100% 时必然错位。
 * offset* 系列不受 transform 影响，与内层绝对定位的坐标系一致。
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
