import { surfaceStyle } from '../../defaults/style';

export default {
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Input',
      label: '列表标题',
      name: 'header',
      props: { placeholder: '列表顶部标题（可选）' },
    },
    {
      type: 'Select',
      label: '尺寸',
      name: 'size',
      props: {
        options: [
          { label: '默认', value: '' },
          { label: '小', value: 'small' },
          { label: '大', value: 'large' },
        ],
      },
    },
    {
      type: 'Switch',
      label: '显示边框',
      name: 'bordered',
    },
    {
      type: 'Switch',
      label: '显示分割线',
      name: 'split',
    },
    {
      type: 'Input',
      label: '空数据文案',
      name: 'emptyText',
      props: { placeholder: '暂无数据' },
    },
    {
      type: 'Title',
      label: '数据配置',
      key: 'data',
    },
    {
      type: 'function',
      key: 'dataField',
      label: '数据字段',
      name: 'dataField',
      rendererName: 'ResponseFieldSelect',
      props: { field: 'dataField' },
      help: '接口返回本身是数组时可留空。',
    },
    {
      type: 'Input',
      label: '标题字段',
      name: 'titleField',
      props: { placeholder: '如 name，留空按 title 取值' },
    },
    {
      type: 'Input',
      label: '描述字段',
      name: 'descriptionField',
      props: { placeholder: '如 remark，留空按 description 取值' },
    },
    {
      type: 'Input',
      label: '附加字段',
      name: 'extraField',
      props: { placeholder: '如 time，显示在行尾' },
    },
    {
      type: 'function',
      key: 'listItems',
      label: '列表条目',
      name: 'items',
      rendererName: 'RowsEditor',
      props: {
        dndType: 'LIST_ITEMS',
        addLabel: '+ 添加条目',
        newRow: { title: '条目标题', description: '', extra: '' },
        fields: [
          { key: 'title', placeholder: '标题' },
          { key: 'description', placeholder: '描述（可选）' },
          { key: 'extra', placeholder: '行尾附加信息（可选）' },
        ],
      },
    },
  ],
  config: {
    props: {
      header: '',
      size: '',
      bordered: true,
      split: true,
      emptyText: '暂无数据',
      dataField: '',
      titleField: 'title',
      descriptionField: 'description',
      extraField: 'extra',
      items: [
        { title: '任务一：数据接入', description: '对接上游系统，完成字段映射', extra: '已完成' },
        { title: '任务二：页面搭建', description: '使用编辑器完成页面配置', extra: '进行中' },
        { title: '任务三：发布上线', description: '检查通过后发布到生产环境', extra: '未开始' },
      ],
    },
    style: surfaceStyle(),
    events: [],
    api: {},
  },
};
