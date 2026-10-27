export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Switch', label: '缩放', name: 'showZoom' },
    { type: 'Switch', label: '提示框', name: 'showTooltip' },
    { type: 'Switch', label: '标注线', name: 'showMark' },
    { type: 'Title', label: '字段映射', key: 'dataMap' },
    // 先定数据数组，再定 X 轴字段（X 轴的候选来自数据行的字段）
    { type: 'function', key: 'dataField', rendererName: 'ResponseFieldSelect', props: { field: 'dataField' } },
    { type: 'function', key: 'xField', rendererName: 'ResponseFieldSelect', props: { field: 'xField' } },
    // 字段名下拉 + 接口返回只读预览：生效条件、键的取值、当前显隐状态都在控件里说明
    { type: 'function', key: 'configField', rendererName: 'ConfigFieldEditor', props: { target: 'chart' } },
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
      configField: '',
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
