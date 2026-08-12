/**
 * 组件配置和属性值
 */
import { FormType } from '@free-code/types';

export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: FormType.Title,
      label: '基础配置',
      key: 'basic',
    },
    {
      type: FormType.Switch,
      label: '显示头部',
      name: 'showHeader',
    },
    {
      type: FormType.Input,
      label: '标题',
      name: 'title',
      props: {
        placeholder: '请输入卡片标题',
      },
    },
    {
      type: FormType.Switch,
      label: '毛玻璃效果',
      name: 'glassCard',
    },
    {
      type: FormType.Switch,
      label: '显示分割线',
      name: 'showHeaderSplitLine',
    },
    {
      type: FormType.Switch,
      label: '允许折叠',
      name: 'allowCollapse',
    },
    {
      type: FormType.Input,
      label: '内边距',
      name: 'padding',
      props: {
        placeholder: 'eg: 20px',
      },
    },
    {
      type: FormType.Input,
      label: '圆角',
      name: 'borderRadius',
      props: {
        placeholder: 'eg: 10px',
      },
    },
    {
      type: FormType.Input,
      label: '边框宽度',
      name: 'borderWidth',
      props: {
        placeholder: 'eg: 1px',
      },
    },
    {
      type: FormType.Input,
      label: '内容最大高度',
      name: 'maxContentHeight',
      props: {
        placeholder: 'eg: 1000px',
      },
    },
    {
      type: FormType.Title,
      label: '插槽配置',
      key: 'slotConfig',
    },
    {
      type: FormType.Switch,
      label: '显示头部插槽',
      name: 'showSlotHeader',
    },
    {
      type: FormType.Switch,
      label: '显示底部插槽',
      name: 'showSlotFooter',
    },
  ],
  config: {
    // 组件默认属性值
    props: {
      title: '卡片标题',
      showHeader: true,
      glassCard: false,
      padding: '20px',
      borderRadius: '10px',
      borderWidth: '1px',
      showHeaderSplitLine: false,
      allowCollapse: false,
      maxContentHeight: '1000px',
      showSlotHeader: true,
      showSlotFooter: false,
    },
    style: {
      padding: '20px',
      backgroundColor: 'var(--background-color)',
    },
    events: [],
    api: {},
    source: '',
  },
  // 组件事件
  events: [],
  // ========== 非 default 插槽声明 ==========
  slots: [
    {
      name: '__dropZone__',
      virtual: true,
      props: {
        height: '56px',
      },
    },
    {
      name: 'header',
      label: '头部',
      placeholder: '拖入组件到头部',
    },
    {
      name: 'footer',
      label: '底部',
      placeholder: '拖入组件到底部',
    },
  ],
};
