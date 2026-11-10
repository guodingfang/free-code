import { cardStyle } from '../../defaults/style';

export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Switch', label: '显示头部', name: 'showHeader' },
    { type: 'Input', label: '标题', name: 'title', props: { placeholder: '请输入卡片标题' } },
    { type: 'Input', label: '副标题', name: 'subtitle', props: { placeholder: '请输入卡片副标题' } },
    { type: 'Switch', label: '显示分割线', name: 'showHeaderSplitLine' },
    { type: 'Switch', label: '允许折叠', name: 'allowCollapse' },
    { type: 'Input', label: '内容最大高度', name: 'maxContentHeight', props: { placeholder: '如 1000px' } },
    { type: 'Title', label: '数据源字段', key: 'dataMap' },
    {
      type: 'Input',
      label: '数据字段',
      name: 'dataField',
      props: { placeholder: '如 data，API 返回中数据体的字段名' },
    },
    { type: 'Input', label: '标题字段', name: 'titleField', props: { placeholder: '如 name，绑定数据源后作为标题' } },
    { type: 'Input', label: '副标题字段', name: 'subtitleField', props: { placeholder: '如 status' } },
    {
      type: 'Input',
      label: '正文字段',
      name: 'contentField',
      props: { placeholder: '如 description，无子组件时展示' },
    },
    { type: 'Title', label: '插槽配置', key: 'slotConfig' },
    {
      type: 'Switch',
      label: '显示头部插槽',
      name: 'showSlotHeader',
      help: '需要同时开启「显示头部」，头部插槽才会显示',
    },
    { type: 'Switch', label: '显示底部插槽', name: 'showSlotFooter' },
  ],
  config: {
    props: {
      title: '卡片标题',
      subtitle: '',
      showHeader: true,
      showHeaderSplitLine: false,
      allowCollapse: false,
      maxContentHeight: '1000px',
      dataField: '',
      titleField: '',
      subtitleField: '',
      contentField: '',
      showSlotHeader: true,
      showSlotFooter: false,
    },
    style: cardStyle(),
    events: [],
    api: {},
    source: '',
  },
  events: [],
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
