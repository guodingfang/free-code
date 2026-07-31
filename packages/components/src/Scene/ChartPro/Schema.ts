export default {
  attrs: [
    { type: 'Title', label: '图表类型', key: 'chartType' },
    {
      type: 'Select', label: '类型', name: 'chartType', props: { options: [
        { value: 'bar', label: '柱状图' }, { value: 'line', label: '折线图' },
      ]},
    },
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Input', label: '标题', name: 'title', props: { placeholder: '业务图表' } },
    { type: 'Input', label: '高度', name: 'height', props: { placeholder: '350px' } },
    { type: 'Switch', label: '堆叠', name: 'stack' },
    { type: 'Title', label: 'X轴(逗号分隔)', key: 'xAxis' },
    { type: 'TextArea', label: 'X轴', name: 'xAxis', props: { rows: 2, placeholder: '1月, 2月, 3月, 4月' } },
    { type: 'Title', label: '系列数据', key: 'series' },
    { type: 'function', key: 'seriesEditor', rendererName: 'SeriesEditor' },
  ],
  config: {
    props: {
      chartType: 'bar', title: '业务图表', height: '350px', stack: false,
      xAxis: '1月, 2月, 3月, 4月',
      series: [
        { name: '销售额', data: [120, 200, 150, 80] },
        { name: '利润', data: [30, 60, 20, 40], color: '#67c23a' },
      ],
    },
    style: { padding: '20px', backgroundColor: '#fff', borderRadius: '4px' },
  },
};
