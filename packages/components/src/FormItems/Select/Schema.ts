import { formItemNameAttr } from '../formItemName';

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
    formItemNameAttr(),
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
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
      type: 'Input',
      label: '占位符',
      name: ['formWrap', 'placeholder'],
      props: {
        placeholder: '请选择',
      },
    },
    {
      type: 'Switch',
      label: '可清空',
      name: ['formWrap', 'clearable'],
    },
    {
      type: 'Switch',
      label: '可搜索',
      name: ['formWrap', 'filterable'],
    },
    {
      type: 'Switch',
      label: '多选',
      name: ['formWrap', 'multiple'],
    },
    {
      type: 'Switch',
      label: '全选表头',
      name: 'selectAll',
      help: '多选时在下拉顶部显示「全选」勾选框与搜索框；单选无效。',
    },
    {
      type: 'Input',
      label: '全选文案',
      name: 'selectAllLabel',
      props: { placeholder: '全选' },
    },
    {
      type: 'Switch',
      label: '表头搜索框',
      name: 'selectAllSearchable',
      help: '关闭后只留全选勾选，不显示下拉内搜索框。',
    },
    {
      type: 'InputNumber',
      label: '最多选几项',
      name: ['formWrap', 'multipleLimit'],
      props: { placeholder: '不限', min: 1, step: 1 },
      help: '仅在多选时生效；留空表示不限选几项。',
    },
    {
      type: 'InputNumber',
      label: '显示标签数',
      name: ['formWrap', 'maxCollapseTags'],
      props: { placeholder: '不限', min: 1, step: 1 },
      help: '多选时最多展示几个已选项，超出的折叠成 +N（悬停可查看全部）；留空表示全部展示。',
    },
    {
      type: 'Switch',
      label: '只读',
      name: ['formWrap', 'readonly'],
    },
    {
      type: 'Switch',
      label: '禁用',
      name: ['formWrap', 'disabled'],
    },
    {
      type: 'function',
      key: 'optionsEditor',
      rendererName: 'OptionsEditor',
    },
  ],
  config: {
    props: {
      formItem: {
        label: '下拉框',
      },
      options: [
        { label: '选项1', value: '1' },
        { label: '选项2', value: '2' },
      ],
      formWrap: {
        placeholder: '请选择',
        clearable: true,
        filterable: false,
        multiple: false,
        disabled: false,
        size: '',
      },
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
