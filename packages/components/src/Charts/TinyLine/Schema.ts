export default {
  attrs: [
    { type: 'Title', label: '样式', key: 'style' },
    { type: 'Input', label: '高度', name: 'height', props: { placeholder: '100px' } },
    { type: 'ColorPicker', label: '线条颜色', name: 'color' },
    { type: 'Switch', label: '平滑曲线', name: 'smooth' },
    { type: 'Switch', label: '面积填充', name: 'areaFill' },
    { type: 'Title', label: '数据', key: 'data' },
    { type: 'function', key: 'dataEditor', rendererName: 'DataArrayEditor' },
  ],
  config: {
    props: { height: '100px', color: '#409eff', smooth: true, areaFill: false, data: [10, 20, 30, 40, 50, 30, 70] },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
