/**
 * AI 助手的空会话引导。
 *
 * 点击示例只回填输入框，不直接发送 —— 用户还有机会补上具体字段名 / 选中元素等上下文。
 */
import type { AiChatPromptItem, AiChatWelcome } from '@free-code/ai';

export const aiAssistantWelcome: AiChatWelcome = {
  title: '你好，我是 AI 页面助手',
  description: '描述你想搭建或调整的内容，我会先给出实施规划；确认后生成页面，校验通过再应用到画布。',
};

export const aiAssistantPrompts: AiChatPromptItem[] = [
  {
    key: 'list-page',
    label: '搭建列表页',
    description: '带查询条件的列表页',
    prompt: '帮我搭建一个带查询条件的列表页，查询区包含文本输入和日期范围，下面是数据表格和分页。',
  },
  {
    key: 'modify-selected',
    label: '调整选中组件',
    description: '按当前选中元素修改',
    prompt: '调整当前选中的组件：让它的标题更醒目，并补充一段说明文字。',
  },
  {
    key: 'style',
    label: '统一页面样式',
    description: '间距与配色',
    prompt: '统一页面整体间距与留白，保持现有结构不变。',
  },
  {
    key: 'dashboard',
    label: '数据看板',
    description: '指标卡 + 图表',
    prompt: '搭建一个数据看板：顶部放四个指标卡，下面放一个折线图和一个饼图。',
  },
];
