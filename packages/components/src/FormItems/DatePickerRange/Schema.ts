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
      label: '开始占位符',
      name: ['formWrap', 'startPlaceholder'],
      props: {
        placeholder: '开始日期',
      },
    },
    {
      type: 'Input',
      label: '结束占位符',
      name: ['formWrap', 'endPlaceholder'],
      props: {
        placeholder: '结束日期',
      },
    },
    {
      type: 'Input',
      label: '显示格式',
      name: ['formWrap', 'format'],
      props: {
        placeholder: 'YYYY-MM-DD',
      },
    },
    {
      type: 'Input',
      label: '值格式',
      name: ['formWrap', 'valueFormat'],
      props: {
        placeholder: 'YYYY-MM-DD',
      },
    },
    {
      type: 'Switch',
      label: '可清空',
      name: ['formWrap', 'clearable'],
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
      type: 'Title',
      label: '区间规则',
      key: 'rangeLimit',
    },
    {
      type: 'Select',
      label: '跨度',
      name: ['formWrap', 'rangeLimit', 'cross'],
      help: '不跨月 = 端点必须落在同一个月；不跨年 = 落在同一业务年度。对「手选日期」与「变量默认值」同时生效。',
      props: {
        placeholder: '不限制',
        clearable: true,
        options: [
          { label: '不限制', value: 'none' },
          { label: '不跨月', value: 'month' },
          { label: '不跨年', value: 'year' },
        ],
      },
    },
    {
      type: 'InputNumber',
      label: '最长天数',
      name: ['formWrap', 'rangeLimit', 'maxSpanDays'],
      help: '含首尾天数，如 30 = 最多 30 天；留空表示不限制。',
      props: { min: 1, max: 366, placeholder: '不限' },
    },
    {
      type: 'Input',
      label: '年度起始',
      name: ['formWrap', 'rangeLimit', 'yearStart'],
      help: '业务年度起点，格式 MM-DD，缺省 01-01；只在「不跨年」时生效。',
      props: { placeholder: '01-01', maxlength: 5 },
    },
  ],
  config: {
    props: {
      formItem: {
        label: '日期范围',
      },
      formWrap: {
        startPlaceholder: '开始日期',
        endPlaceholder: '结束日期',
        format: 'YYYY-MM-DD',
        valueFormat: 'YYYY-MM-DD',
        clearable: true,
        readonly: false,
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
