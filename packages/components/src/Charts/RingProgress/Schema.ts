export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'InputNumber', label: '百分比', name: 'percentage', props: { min: 0, max: 100 } },
    { type: 'ColorPicker', label: '颜色', name: 'color' },
    { type: 'InputNumber', label: '线宽', name: 'strokeWidth', props: { min: 1, max: 30, placeholder: '6' } },
    { type: 'InputNumber', label: '宽度', name: 'width', props: { min: 40, step: 10, placeholder: '120' } },
    { type: 'Switch', label: '显示文字', name: 'showText' },
    {
      type: 'Select',
      label: '状态',
      name: 'status',
      props: {
        options: [
          { value: '', label: '默认' },
          { value: 'success', label: '成功' },
          { value: 'warning', label: '警告' },
          { value: 'exception', label: '异常' },
        ],
      },
    },
  ],
  config: {
    props: { percentage: 60, color: '', strokeWidth: 6, width: 120, showText: true, status: '' },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
