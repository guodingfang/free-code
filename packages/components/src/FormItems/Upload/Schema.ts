import { formItemNameAttr } from '../formItemName';

export default {
  attrs: [
    { type: 'Title', label: '标签配置', key: 'formItem' },
    { type: 'Input', label: '标题', name: ['formItem', 'label'], props: { placeholder: '请输入文本标题' } },
    formItemNameAttr(),
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Input', label: '上传地址', name: 'action', props: { placeholder: '/api/upload' } },
    { type: 'Input', label: '字段名', name: 'name', props: { placeholder: 'file' } },
    { type: 'Input', label: '请求头(JSON)', name: 'headers', props: { placeholder: '{"Token":"xxx"}' } },
    { type: 'Input', label: '文件类型', name: 'accept', props: { placeholder: 'image/*' } },
    { type: 'InputNumber', label: '数量限制', name: 'limit', props: { min: 1 } },
    {
      type: 'Select',
      label: '列表类型',
      name: 'listType',
      props: {
        options: [
          { label: '文本', value: 'text' },
          { label: '图片', value: 'picture' },
          { label: '卡片', value: 'picture-card' },
        ],
      },
    },
    { type: 'Switch', label: '多选', name: 'multiple' },
    { type: 'Switch', label: '拖拽上传', name: 'drag' },
    { type: 'Switch', label: '自动上传', name: 'autoUpload' },
    { type: 'Switch', label: '显示文件列表', name: 'showFileList' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
  ],
  config: {
    props: {
      formItem: { label: '上传' },
      action: '/api/upload',
      name: 'file',
      multiple: false,
      drag: false,
      autoUpload: true,
      showFileList: true,
      listType: 'text',
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
