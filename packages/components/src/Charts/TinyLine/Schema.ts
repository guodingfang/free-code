export default {
  attrs: [
    { type: 'Title', label: '样式', key: 'style' },
    { type: 'ColorPicker', label: '线条颜色', name: 'color' },
    { type: 'Switch', label: '平滑曲线', name: 'smooth' },
    { type: 'Switch', label: '面积填充', name: 'areaFill' },
    { type: 'Title', label: '字段映射', key: 'dataMap' },
    {
      type: 'function',
      key: 'dataField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'dataField' },
      help: '先在「数据」页签绑定接口。接口返回中承载数据数组的字段名：迷你折线图的数值取自这个数组，如返回 { "list": [...] } 时选 list。',
    },
    {
      type: 'function',
      key: 'valueField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'valueField' },
      help: '数值取数据行里的哪个字段；留空则按行内的 value 字段取值。数据行本身是数字时直接使用。',
    },
    { type: 'Title', label: '静态数据', key: 'data' },
    { type: 'function', key: 'dataEditor', rendererName: 'DataArrayEditor' },
  ],
  config: {
    props: { color: '', smooth: true, areaFill: false, dataField: '', valueField: '', data: [] },
    style: { height: '100px', backgroundColor: 'var(--background-color)' },
  },
};
