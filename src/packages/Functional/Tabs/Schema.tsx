import TabSetting from './TabSetting';

export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Title',
      label: '页签配置',
    },
    {
      type: 'function',
      render(formData: any) {
        return <TabSetting formData={formData} />;
      },
    },
    {
      type: 'Title',
      label: '基础配置',
    },
    {
      type: 'Select',
      label: '风格类型',
      name: 'type',
      props: {
        options: [
          { value: '', label: '常规' },
          { value: 'card', label: '卡片' },
          { value: 'border-card', label: '带边框卡片' },
        ],
      },
    },
    {
      type: 'Select',
      label: '风格类型',
      name: 'tab-position',
      props: {
        options: [
          { value: 'top', label: '上' },
          { value: 'right', label: '右' },
          { value: 'bottom', label: '下' },
          { value: 'left', label: '左' },
        ],
      },
    },
    {
      type: 'Input',
      label: '初始值',
      name: 'defaultActiveKey',
    },
    {
      type: 'Switch',
      label: '是否可关闭',
      name: 'closable',
    },
    {
      type: 'Switch',
      label: '是否可增加',
      name: 'addable',
    },
    {
      type: 'Switch',
      label: '是否自撑开',
      name: 'stretch',
    },
  ],
  config: {
    type: '',
    tabPosition: 'top',
    defaultActiveKey: 'active1',
    closable: false,
    addable: false,
    stretch: false,
  },
};
