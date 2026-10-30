import { formItemNameAttr } from '../formItemName';

export default {
  attrs: [
    { type: 'Title', label: '标签配置', key: 'formItem' },
    { type: 'Input', label: '标题', name: ['formItem', 'label'], props: { placeholder: '请输入文本标题' } },
    formItemNameAttr(),
    { type: 'Title', label: '基础配置', key: 'basic' },
    {
      type: 'Select',
      label: '尺寸',
      name: 'size',
      props: {
        options: [
          { label: '默认', value: '' },
          { label: '小', value: 'small' },
          { label: '大', value: 'large' },
        ],
      },
    },
    { type: 'Input', label: '占位符', name: 'placeholder', props: { placeholder: '请选择' } },
    { type: 'Switch', label: '显示全路径', name: 'showAllLevels' },
    { type: 'Switch', label: '多选', name: 'multiple' },
    {
      type: 'InputNumber',
      label: '最多显示几个',
      name: 'maxCollapseTags',
      props: { placeholder: '不限', min: 1, step: 1 },
      help: '多选时最多展示几个已选项，超出的折叠成 +N（悬停可查看全部）；留空表示全部展示。',
    },
    { type: 'Input', label: '分隔符', name: 'separator', props: { placeholder: '/' } },
    {
      type: 'Select',
      label: '展开方式',
      name: 'expandTrigger',
      props: {
        options: [
          { label: '点击', value: 'click' },
          { label: '悬停', value: 'hover' },
        ],
      },
    },
    { type: 'Switch', label: '可清空', name: 'clearable' },
    { type: 'Switch', label: '可搜索', name: 'filterable' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
  ],
  config: {
    props: {
      formItem: { label: '级联选择' },
      options: [
        {
          value: 'guide',
          label: '指南',
          children: [
            { value: 'intro', label: '介绍' },
            { value: 'install', label: '安装' },
          ],
        },
      ],
      size: '',
      placeholder: '请选择',
      showAllLevels: true,
      multiple: false,
      separator: ' / ',
      expandTrigger: 'click',
      clearable: true,
      filterable: false,
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
