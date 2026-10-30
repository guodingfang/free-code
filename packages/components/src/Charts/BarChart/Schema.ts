export default {
  attrs: [
    { type: 'Title', label: '标题', key: 'title' },
    { type: 'Input', label: '图表标题', name: 'title', props: { placeholder: '条形图' } },
    { type: 'Title', label: '样式', key: 'style' },
    { type: 'Switch', label: '堆叠', name: 'stack' },
    { type: 'Switch', label: '显示提示框', name: 'showTooltip' },
    {
      type: 'Select',
      label: '图例位置',
      name: 'legendPosition',
      props: {
        options: [
          { value: 'bottom', label: '下方' },
          { value: 'top', label: '上方' },
          { value: 'none', label: '隐藏' },
        ],
      },
    },
    { type: 'Title', label: '字段映射', key: 'dataMap' },
    {
      type: 'function',
      key: 'dataField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'dataField' },
      help: '接口返回中承载数据数组的字段名：Y 轴与系列数值都取自这个数组。示例：返回 { "list": [...] } 时选 list。',
    },
    {
      type: 'function',
      key: 'yField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'yField' },
      help: 'Y 轴取数据行里的哪个字段。候选来自接口返回的数据行；留空则沿用「Y轴数据」里配置的固定轴。',
    },
    { type: 'Title', label: 'Y轴(逗号分隔)', key: 'yAxisData' },
    {
      type: 'TextArea',
      label: 'Y轴数据',
      name: 'yAxis',
      props: { rows: 2, placeholder: 'Mon, Tue, Wed, Thu, Fri' },
    },
    { type: 'Title', label: '系列数据', key: 'seriesData' },
    { type: 'function', key: 'seriesEditor', rendererName: 'SeriesEditor' },
  ],
  config: {
    props: {
      title: '条形图',
      stack: false,
      showTooltip: true,
      legendPosition: 'top',
      dataField: '',
      yField: '',
      yAxis: 'Mon, Tue, Wed, Thu, Fri',
      series: [{ name: '销量', data: [120, 200, 150, 80, 70] }],
    },
    style: { height: '300px', backgroundColor: 'var(--background-color)' },
  },
};
