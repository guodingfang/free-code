import { PanelTitle } from '@free-code/ui';

/** 配置面板分组标题：吸顶 + 左侧主题色标记，与 Header 的排版节奏一致 */
export const Title = ({ label, ...props }: { label?: string }) => {
  return <PanelTitle variant="section" sticky title={label} {...props} />;
};
