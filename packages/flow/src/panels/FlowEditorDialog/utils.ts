/** 键盘事件目标是否为可编辑文本（输入框/富文本），这些键应交给原生行为 */
export function isTextInput(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element || typeof element.tagName !== 'string') return false;
  const tagName = element.tagName;
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || element.isContentEditable;
}
