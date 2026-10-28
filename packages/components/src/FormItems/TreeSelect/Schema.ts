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
    { type: 'Switch', label: '显示复选框', name: 'showCheckbox' },
    { type: 'Switch', label: '父子不关联', name: 'checkStrictly' },
    { type: 'Switch', label: '点击节点展开', name: 'expandOnClickNode' },
    { type: 'Switch', label: '可清空', name: 'clearable' },
    { type: 'Switch', label: '可搜索', name: 'filterable' },
    { type: 'Switch', label: '多选', name: 'multiple' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
  ],
  config: {
    props: {
      formItem: { label: '树形选择' },
      data: [
        {
          value: '1',
          label: '节点1',
          children: [
            { value: '1-1', label: '节点1-1' },
            { value: '1-2', label: '节点1-2' },
          ],
        },
      ],
      size: '',
      placeholder: '请选择',
      showCheckbox: false,
      checkStrictly: false,
      expandOnClickNode: true,
      clearable: true,
      filterable: false,
      multiple: false,
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
