import { id } from 'element-plus/es/locales.mjs';

const pageData = {
  pageId: '123',
  pageName: '测试',
  preview_img: '',
  config: {
    props: {
      theme: '#0051fc',
    },
    style: {
      color: '#000',
      backgroundColor: '#fff',
      padding: '20px',
    },
    scopeCss: '',
    scopeStyle: {
      color: '#000',
      backgroundColor: '#fff',
      padding: '20px',
    },
    events: [],
    api: {
      sourceType: 'json',
      id: '',
      source: {},
      sourceField: '',
    },
  },
  events: [],
  apis: {},
  elements: [
    {
      id: 'Flex_4z0pzko6sk',
      type: 'Flex',
      name: 'Flex容器',
      elements: [],
    },
    {
      id: 'Div_8dooz702h5',
      type: 'Div',
      name: 'Div容器',
      elements: [],
    },
    {
      id: 'Form_5b2d0szrto',
      type: 'Form',
      name: 'Form容器',
      elements: [],
    },
    {
      id: 'Tabs_49lp968s21',
      type: 'Tabs',
      name: 'Tabs容器',
      elements: [
        {
          id: 'Tab_er59ysmfj4',
          parentId: 'Tabs_49lp968s21',
          type: 'Tab',
          name: '子标签',
        },
        {
          id: 'Tab_dqg2ekku31',
          parentId: 'Tabs_49lp968s21',
          type: 'Tab',
          name: '子标签',
        },
      ],
    },
  ],
  elementsMap: {
    Flex_4z0pzko6sk: {
      type: 'Flex',
      name: 'Flex容器',
      id: 'Flex_4z0pzko6sk',
      config: {
        props: {
          vertical: false,
          wrap: 'nowrap',
          justify: 'center',
          align: 'center',
          gap: 20,
        },
        style: {
          width: '200px',
          height: '150px',
          backgroundColor: '#f00',
          padding: '10px',
        },
        scopeCss: '/* 请在此处添加样式*/\n.marsview{\n    backgroundColor: #f00\n}',
        scopeStyle: {
          width: '200px',
          height: '150px',
          padding: '10px',
        },
        events: [],
        api: {},
        source: '',
      },
      events: [],
      methods: [],
    },
    Div_8dooz702h5: {
      type: 'Div',
      name: 'Div容器',
      id: 'Div_8dooz702h5',
      config: {
        props: {},
        style: {
          padding: '20px',
        },
        events: [],
        api: {},
        source: '',
      },
      events: [],
      methods: [],
    },
    Form_5b2d0szrto: {
      type: 'Form',
      name: 'Form容器',
      id: 'Form_5b2d0szrto',
      config: {
        props: {
          colon: true,
          labelAlign: 'right',
          layout: 'horizontal',
        },
        style: {
          padding: '20px 10px',
          backgroundColor: '#fff',
        },
        events: [],
        api: {},
      },
      events: [
        {
          value: 'onReset',
          name: '重置事件',
        },
        {
          value: 'onChange',
          name: '表单变化事件',
        },
        {
          value: 'onFinish',
          name: '表单提交事件',
        },
      ],
      methods: [
        {
          name: 'reset',
          title: '表单重置',
        },
        {
          name: 'submit',
          title: '表单提交',
        },
        {
          name: 'validate',
          title: '表单校验',
        },
        {
          name: 'init',
          title: '表单初始化',
        },
        {
          name: 'getFormData',
          title: '获取表单数据',
        },
      ],
    },
    Tabs_49lp968s21: {
      type: 'Tabs',
      name: '标签页',
      id: 'Tabs_49lp968s21',
      config: {
        props: {
          type: '',
          size: 'middle',
          tabPosition: 'top',
          defaultActiveKey: 'active1',
          centered: false,
          hideAdd: true,
          destroyInactiveTabPane: false,
          items: [
            {
              id: 'Tab_g2z2m0kmo3k',
              name: 'active1',
              label: 'Tab1',
            },
            {
              id: 'Tab_dqg2ekku31',
              name: 'active2',
              label: 'Tab2',
            },
          ],
        },
        style: {},
        events: [],
      },
      events: [
        {
          value: 'onTabClick',
          name: '点击事件',
        },
        {
          value: 'onChange',
          name: '切换事件',
        },
      ],
      methods: [],
    },
    Tab_er59ysmfj4: {
      id: 'Tab_er59ysmfj4',
      name: '子标签',
      type: 'Tab',
      parentId: 'Tabs_49lp968s21',
      config: {
        props: {
          name: 'active1',
          label: 'Tab1',
          icon: '',
          closable: false,
          forceRender: false,
          disabled: false,
          destroyInactiveTabPane: false,
        },
        style: {},
        events: [],
      },
      events: [],
      methods: [],
    },
    Tab_dqg2ekku31: {
      type: 'Tab',
      name: '子页签',
      parentId: 'Tabs_49lp968s21',
      id: 'Tab_dqg2ekku31',
      config: {
        props: {
          name: 'active2',
          label: 'Tab2',
          icon: '',
          closable: false,
          forceRender: false,
          disabled: false,
          destroyInactiveTabPane: false,
          activeKey: 'Tab2',
          id: 'Tab_dqg2ekku31',
        },
        style: {},
        events: [],
      },
      events: [],
      methods: [],
    },
  },
};

export default pageData;
