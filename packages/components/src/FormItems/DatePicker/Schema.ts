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
      type: 'Select',
      label: '尺寸',
      name: ['formWrap', 'size'],
      props: {
        options: [
          { label: '默认', value: '' },
          { label: '小', value: 'small' },
          { label: '大', value: 'large' },
        ],
      },
    },
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Input',
      label: '占位符',
      name: 'placeholder',
      props: {
        placeholder: '选择日期',
      },
    },
    {
      type: 'Input',
      label: '显示格式',
      name: 'format',
      props: {
        placeholder: 'YYYY-MM-DD',
      },
    },
    {
      type: 'Input',
      label: '值格式',
      name: 'valueFormat',
      props: {
        placeholder: 'YYYY-MM-DD',
      },
    },
    {
      type: 'Switch',
      label: '可编辑',
      name: 'editable',
    },
    {
      type: 'Switch',
      label: '可清空',
      name: 'clearable',
    },
    {
      type: 'Switch',
      label: '只读',
      name: 'readonly',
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
        label: '日期',
      },
      formWrap: {
        placeholder: '选择日期',
        format: 'YYYY-MM-DD',
        editable: true,
        clearable: true,
        readonly: false,
        disabled: false,
        size: '',
      },
    },
  },
};
