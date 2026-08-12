export default {
  attrs: [
    { type: 'Title', label: '标题', key: 'title' },
    { type: 'Input', label: '图表标题', name: 'title', props: { placeholder: '饼图' } },
    { type: 'InputNumber', label: '内径%', name: 'innerRadius', props: { placeholder: '0-80', min: 0, max: 80 } },
    { type: 'Title', label: '样式', key: 'style' },
    { type: 'Input', label: '高度', name: 'height', props: { placeholder: '300px' } },
    {
      type: 'Select', label: '图例位置', name: 'legendPosition', props: { options: [
        { value: 'bottom', label: '下方' }, { value: 'top', label: '上方' },
        { value: 'left', label: '左侧' }, { value: 'right', label: '右侧' },
        { value: 'none', label: '隐藏' },
      ]},
    },
    { type: 'Switch', label: '显示标签', name: 'showLabel' },
    { type: 'Title', label: '数据', key: 'data' },
    { type: 'function', key: 'dataEditor', rendererName: 'PieDataEditor' },
  ],
  config: {
    props: {
      title: '饼图', innerRadius: 0, height: '300px', legendPosition: 'top', showLabel: true,
      data: [{ name: 'A', value: 40 }, { name: 'B', value: 35 }, { name: 'C', value: 25 }],
    },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
