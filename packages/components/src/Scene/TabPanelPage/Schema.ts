/**
 * 组件配置和属性值
 */
import { FormType } from '@free-code/types';
import { containerStyle } from '../../defaults/style';

export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: FormType.Title,
      label: '基础配置',
      key: 'basic',
    },
    {
      type: FormType.Input,
      label: '标题',
      name: 'title',
      props: {
        placeholder: '请输入页面标题',
      },
    },
    {
      type: FormType.Switch,
      label: '显示头部',
      name: 'showHeader',
    },
    {
      type: FormType.Switch,
      label: '自动内容高度',
      name: 'autoContentHeight',
    },
    {
      type: FormType.Switch,
      label: '显示头部插槽',
      name: 'showSlotHeader',
    },
    {
      type: FormType.InputNumber,
      label: '内容区间隙',
      name: 'contentGap',
      help: '内容区内组件之间的纵向间距，单位 px；0 表示贴在一起',
      props: {
        min: 0,
        step: 4,
        placeholder: '单位 px',
      },
    },
  ],
  config: {
    // 组件默认属性值
    props: {
      title: '标签页面板',
      showHeader: true,
      autoContentHeight: true,
      showSlotHeader: true,
      contentGap: 0,
    },
    style: containerStyle(),
    events: [],
    api: {},
    source: '',
  },
  // 组件事件
  events: [],
  // 插槽声明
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
  ],
};
