export default {
  attrs: [
    { type: 'Title', label: '标题', key: 'title' },
    { type: 'Input', label: '图表标题', name: 'title', props: { placeholder: '条形图' } },
    { type: 'Title', label: '样式', key: 'style' },
    { type: 'Input', label: '高度', name: 'height', props: { placeholder: '300px' } },
    { type: 'Switch', label: '堆叠', name: 'stack' },
    {
      type: 'Select', label: '图例位置', name: 'legendPosition', props: { options: [
        { value: 'bottom', label: '下方' }, { value: 'top', label: '上方' }, { value: 'none', label: '隐藏' },
      ]},
    },
    { type: 'Title', label: 'Y轴(逗号分隔)', key: 'yAxisData' },
    {
      type: 'TextArea', label: 'Y轴数据', name: 'yAxisDataText',
      props: { rows: 2, placeholder: 'Mon, Tue, Wed, Thu, Fri' },
    },
    { type: 'Title', label: '系列数据', key: 'seriesData' },
    { type: 'function', key: 'seriesEditor', rendererName: 'SeriesEditor' },
  ],
  config: {
    props: {
      title: '条形图', height: '300px', stack: false, legendPosition: 'top',
      yAxis: 'Mon, Tue, Wed, Thu, Fri',
      series: [{ name: '销量', data: [120, 200, 150, 80, 70] }],
    },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
