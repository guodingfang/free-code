import { surfaceStyle } from '../../defaults/style';

export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    {
      type: 'Input',
      label: '描述文字',
      name: 'description',
      props: { placeholder: '暂无数据' },
    },
    {
      type: 'Input',
      label: '图片地址',
      name: 'image',
      material: 'image',
      props: { placeholder: '留空使用内置插图' },
      help: '填图片 URL 会替换内置插图。',
    },
    {
      type: 'InputNumber',
      label: '图片尺寸',
      name: 'imageSize',
      props: { min: 40, step: 10, placeholder: '默认' },
      help: '插图宽度（px），留空沿用 EP 默认尺寸。',
    },
  ],
  config: {
    props: {
      description: '暂无数据',
      image: '',
      imageSize: undefined,
    },
    style: surfaceStyle(),
    events: [],
  },
};
