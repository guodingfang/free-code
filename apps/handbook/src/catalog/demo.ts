import { configRegistry } from '@free-code/components';
import type { ComItemType, ComponentEntryType } from '@free-code/types';
import { cloneConfig } from '../utils/nestedModel';

/**
 * 预览用元素树：根节点用组件默认配置（或用户在手册里改过的配置），
 * 容器类组件补一组示例子节点，否则空容器在手册里什么也看不到。
 * 这张表只服务「预览好看一点」，不属于组件元数据；新增组件不写它也能正常展示。
 */
interface DemoNode {
  type: string;
  props?: Record<string, any>;
  /** 用外部传入的完整配置（根节点展示用户改过的配置时用） */
  config?: any;
  children?: DemoNode[];
}

const text = (content: string): DemoNode => ({ type: 'Text', props: { text: content } });

const DEMO_CHILDREN: Record<string, DemoNode[]> = {
  Flex: [text('弹性子项一'), text('弹性子项二'), text('弹性子项三')],
  Div: [text('容器内容')],
  Grid: [text('网格内容一'), text('网格内容二')],
  Form: [
    { type: 'Input', props: { formItem: { label: '示例字段' } } },
    { type: 'Button', props: { label: '提交' } },
  ],
  Row: [
    { type: 'Col', props: { span: 12 }, children: [text('左列')] },
    { type: 'Col', props: { span: 12 }, children: [text('右列')] },
  ],
  Col: [text('列内容')],
  Tabs: [
    { type: 'Tab', props: { label: '标签一', name: 'active1' }, children: [text('第一个标签页')] },
    { type: 'Tab', props: { label: '标签二', name: 'active2' }, children: [text('第二个标签页')] },
  ],
  Tab: [text('选项卡内容')],
  SearchForm: [{ type: 'Input', props: { formItem: { label: '查询条件' } } }],
  PageContainer: [text('页面内容')],
  TabPanelPage: [text('面板内容')],
  CardPro: [text('卡片内容')],
  Space: [text('间距一'), text('间距二')],
  Composite: [text('组合内容')],
};

/** 只能放在父组件内部的子组件：预览时包一层父组件，否则 Element Plus 报 usage 错误且渲染为空 */
const DEMO_PARENTS: Record<string, string> = {
  Tab: 'Tabs',
};

/** 子组件默认配置里的空值在包一层父组件后会失配（如 Tab 的 name 对不上 Tabs 的 activeKey），预览时补上 */
const WRAPPED_PROP_DEFAULTS: Record<string, Record<string, any>> = {
  Tab: { label: '标签一', name: 'active1' },
};

/** 撑满宽度但没有高度的容器在预览区里会塌成 0 高 */
const STYLE_OVERRIDES: Record<string, Record<string, string>> = {
  PageContainer: { height: '320px' },
  TabPanelPage: { height: '320px' },
};

export interface DemoModel {
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
}

export function buildDemoModel(type: string, title: string, config: any): DemoModel {
  const elementsMap: Record<string, ComponentEntryType> = {};
  let sequence = 0;

  const buildNode = (node: DemoNode, nodeConfig: any, name: string): ComItemType => {
    sequence += 1;
    const id = `demo-${node.type.toLowerCase()}-${sequence}`;
    elementsMap[id] = {
      id,
      type: node.type,
      name,
      config: nodeConfig,
      events: [],
      methods: [],
      api: {},
    };
    return {
      id,
      type: node.type,
      name,
      elements: (node.children || []).map((child, index) => {
        const childConfig = child.config
          ? cloneConfig(child.config)
          : cloneConfig(configRegistry[child.type]?.config || {});
        Object.assign(childConfig.props || (childConfig.props = {}), child.props || {});
        return buildNode(child, childConfig, `${name} ${index + 1}`);
      }),
      slots: buildSlotElements(node, name),
    };
  };

  // 组件 Schema 声明了具名插槽时，给每个插槽放一个文本节点，避免预览里是空的
  const buildSlotElements = (node: DemoNode, name: string) => {
    const slotDefs = ((configRegistry[node.type]?.slots || []) as Array<{ name: string; virtual?: boolean }>).filter(
      (slot) => !slot.virtual && slot.name !== 'default',
    );
    if (!slotDefs.length) return undefined;
    return slotDefs.map((slot) => {
      const slotConfig = cloneConfig(configRegistry.Text?.config || {});
      Object.assign(slotConfig.props || (slotConfig.props = {}), { text: `${name} · ${slot.name}` });
      return { name: slot.name, elements: [buildNode({ type: 'Text' }, slotConfig, `${name} ${slot.name}`)] };
    });
  };

  const rootConfig = cloneConfig(config);
  const styleOverride = STYLE_OVERRIDES[type];
  if (styleOverride) Object.assign(rootConfig.style || (rootConfig.style = {}), styleOverride);

  const parentType = DEMO_PARENTS[type];
  if (parentType) {
    const wrappedConfig = cloneConfig(rootConfig);
    const wrappedProps = wrappedConfig.props || (wrappedConfig.props = {});
    Object.entries(WRAPPED_PROP_DEFAULTS[type] || {}).forEach(([key, value]) => {
      if (wrappedProps[key] === '' || wrappedProps[key] === undefined) wrappedProps[key] = value;
    });
    const parentConfig = cloneConfig(configRegistry[parentType]?.config || {});
    const parentNode: DemoNode = {
      type: parentType,
      children: [{ type, config: wrappedConfig, children: DEMO_CHILDREN[type] || [] }],
    };
    return { elements: [buildNode(parentNode, parentConfig, title)], elementsMap };
  }

  const root: ComItemType = buildNode({ type, children: DEMO_CHILDREN[type] || [] }, rootConfig, title);
  return { elements: [root], elementsMap };
}
