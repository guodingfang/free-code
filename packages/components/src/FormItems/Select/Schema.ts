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
        placeholder: '请选择',
      },
    },
    {
      type: 'Switch',
      label: '可清空',
      name: 'clearable',
    },
    {
      type: 'Switch',
      label: '可搜索',
      name: 'filterable',
    },
    {
      type: 'Switch',
      label: '多选',
      name: 'multiple',
    },
    {
      type: 'Switch',
      label: '禁用',
      name: 'disabled',
    },
    {
      type: 'function',
      label: '选项数据',
      rendererName: 'SelectOptionsEditor',
      key: 'selectOptions',
    },
  ],
  config: {
    props: {
      formItem: {
        label: '下拉框',
      },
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
      width: '220px',
    },
  },
};
