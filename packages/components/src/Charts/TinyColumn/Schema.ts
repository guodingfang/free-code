export default {
  attrs: [
    { type: 'Title', label: '样式', key: 'style' },
    { type: 'ColorPicker', label: '柱体颜色', name: 'color' },
    { type: 'Title', label: '数据', key: 'data' },
    { type: 'function', key: 'dataEditor', rendererName: 'DataArrayEditor' },
  ],
  config: {
    props: { color: 'var(--primary-color)', data: [10, 20, 30, 40, 50, 30, 70] },
    style: { height: '100px', backgroundColor: 'var(--background-color)' },
  },
};
