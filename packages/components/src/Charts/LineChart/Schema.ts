export default {
  attrs: [
    { type: 'Title', label: '标题', key: 'title' },
    { type: 'Input', label: '图表标题', name: 'title', props: { placeholder: '折线图' } },
    { type: 'Title', label: '样式', key: 'style' },
    { type: 'Input', label: '高度', name: 'height', props: { placeholder: '300px' } },
    { type: 'Switch', label: '平滑曲线', name: 'smooth' },
    { type: 'Switch', label: '面积填充', name: 'areaFill' },
    {
      type: 'Select', label: '图例位置', name: 'legendPosition', props: { options: [
        { value: 'bottom', label: '下方' }, { value: 'top', label: '上方' }, { value: 'none', label: '隐藏' },
      ]},
    },
    { type: 'Title', label: 'X轴(逗号分隔)', key: 'xAxisData' },
    {
      type: 'TextArea', label: 'X轴数据', name: 'xAxis',
      props: { rows: 2, placeholder: 'Mon, Tue, Wed, Thu, Fri' },
    },
    { type: 'Title', label: '系列数据', key: 'seriesData' },
    { type: 'function', key: 'seriesEditor', rendererName: 'SeriesEditor' },
  ],
  config: {
    props: {
      title: '折线图', height: '300px', smooth: false, areaFill: false, legendPosition: 'top',
      xAxis: 'Mon, Tue, Wed, Thu, Fri',
      series: [
        { name: '销量', data: [120, 200, 150, 80, 70] },
        { name: '利润', data: [30, 60, 20, 40, 25], color: '#67c23a' },
      ],
    },
    style: { backgroundColor: 'var(--background-color)' },
  },
};
