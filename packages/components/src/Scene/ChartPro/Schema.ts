export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Title', label: '功能开关', key: 'features' },
    { type: 'Switch', label: '缩放', name: 'showZoom' },
    { type: 'Switch', label: '提示框', name: 'showTooltip' },
    { type: 'Switch', label: '标注线', name: 'showMark' },
    { type: 'Title', label: 'X轴(逗号分隔)', key: 'xAxis' },
    { type: 'TextArea', label: 'X轴', name: 'xAxis', props: { rows: 2, placeholder: '1月, 2月, 3月, 4月, 5月' } },
    { type: 'Input', label: 'X轴字段', name: 'xField', props: { placeholder: '如 month，绑定数据源后作为 X 轴' } },
    {
      type: 'Input',
      label: '数据字段',
      name: 'dataField',
      props: { placeholder: '如 list，API 返回中数据数组的字段名' },
    },
    {
      type: 'Input',
      label: '系列配置字段',
      name: 'seriesConfigField',
      props: { placeholder: '如 seriesConfig，API 返回中控制系列显隐' },
    },
    { type: 'Title', label: '图表数据', key: 'grids' },
    { type: 'function', key: 'gridEditor', rendererName: 'ChartGridEditor' },
  ],
  config: {
    props: {
      showZoom: true,
      showTooltip: true,
      showMark: false,
      xAxis: '1月, 2月, 3月, 4月, 5月',
      xField: '',
      dataField: '',
      seriesConfigField: '',
      grids: [
        {
          title: '销售额与增长率',
          unit: ['万元', '%'],
          series: [
            { name: '销售额', type: 'bar', data: [120, 200, 150, 80, 70], yAxis: 'left', stack: '', field: '' },
            { name: '增长率', type: 'line', data: [12, 18, 15, 9, 7], yAxis: 'right', stack: '', field: '' },
          ],
        },
      ],
    },
    style: { height: '400px', padding: '20px', backgroundColor: 'var(--background-color)', borderRadius: '4px' },
  },
};
