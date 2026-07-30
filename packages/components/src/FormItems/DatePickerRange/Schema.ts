/**
 * 组件配置和属性值
 */
export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Title',
      label: '标签配置',
      key: 'formItem',
    },
    {
      type: 'Input',
      label: '标题',
      name: ['formItem', 'label'],
      props: {
        placeholder: '请输入文本标题',
      },
    },
    {
      type: 'Input',
      label: '字段',
      name: ['formItem', 'name'],
      props: {
        placeholder: '请输入提交字段',
      },
    },
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Input',
      label: '开始占位符',
      name: 'startPlaceholder',
      props: {
        placeholder: '开始日期',
      },
    },
    {
      type: 'Input',
      label: '结束占位符',
      name: 'endPlaceholder',
      props: {
        placeholder: '结束日期',
      },
    },
    {
      type: 'Switch',
      label: '可清空',
      name: 'clearable',
    },
    {
      type: 'Switch',
      label: '禁用',
      name: 'disabled',
    },
  ],
  config: {
    props: {
      formItem: {
        label: '日期范围',
      },
      startPlaceholder: '开始日期',
      endPlaceholder: '结束日期',
      clearable: true,
      disabled: false,
    },
  },
};
