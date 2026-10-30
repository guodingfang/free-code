export default {
  attrs: [
    { type: 'Title', label: '标题', key: 'title' },
    { type: 'Input', label: '图表标题', name: 'title', props: { placeholder: '折线图' } },
    { type: 'Title', label: '样式', key: 'style' },
    { type: 'Switch', label: '平滑曲线', name: 'smooth' },
    { type: 'Switch', label: '面积填充', name: 'areaFill' },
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
      help: '接口返回中承载数据数组的字段名：X 轴与系列数值都取自这个数组。示例：返回 { "list": [...] } 时选 list。',
    },
    {
      type: 'function',
      key: 'xField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'xField' },
      help: 'X 轴取数据行里的哪个字段。候选来自接口返回的数据行；留空则沿用「X轴数据」里配置的固定轴。',
    },
    { type: 'Title', label: 'X轴(逗号分隔)', key: 'xAxisData' },
    {
      type: 'TextArea',
      label: 'X轴数据',
      name: 'xAxis',
      props: { rows: 2, placeholder: 'Mon, Tue, Wed, Thu, Fri' },
    },
    { type: 'Title', label: '系列数据', key: 'seriesData' },
    { type: 'function', key: 'seriesEditor', rendererName: 'SeriesEditor' },
  ],
  config: {
    props: {
      title: '折线图',
      smooth: false,
      areaFill: false,
      showTooltip: true,
      legendPosition: 'top',
      dataField: '',
      xField: '',
      xAxis: 'Mon, Tue, Wed, Thu, Fri',
      series: [
        { name: '销量', data: [120, 200, 150, 80, 70] },
        { name: '利润', data: [30, 60, 20, 40, 25], color: 'var(--success-color)' },
      ],
    },
    style: { height: '300px', backgroundColor: 'var(--background-color)' },
  },
};
