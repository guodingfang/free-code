import { defineStore } from 'pinia';
import { ComponentType, ApiDefinition, EventType, ComItemType, PageVariable, PageConfigProps } from '@free-code/types';
import type { CSSProperties } from 'vue';
import { useDataStore } from './data';
import { useVariableStore } from './variable';

export interface PageState {
  pageId: string;
  pageName: string;
  preview_img: string;
  // 页面配置数据
  config: {
    props: PageConfigProps;
    // 页面综合样式(scopeCss + scopeStyle)
    style: CSSProperties;
    scopeCss: string;
    scopeStyle: CSSProperties;
    events: EventType[];
    api: {
      sourceType: 'json' | 'api';
      id: string;
      source: any;
      sourceField: string;
    };
  };
  events: Array<{ name: string; value: string }>;
  apis?: Record<string, ApiDefinition>;
  variables?: PageVariable[];
  elements: ComItemType[];
  elementsMap: { [key: string]: ComponentType };
}

export const usePageStore = defineStore('page', {
  state: (): PageState => {
    return {
      pageId: '',
      pageName: '',
      preview_img: '',
      config: {
        props: {},
        style: {},
        scopeCss: '',
        scopeStyle: {},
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
      variables: [],
      elements: [],
      elementsMap: {},
    };
  },
  actions: {
    setPageData(data: any) {
      this.pageId = data.pageId;
      this.pageName = data.pageName;
      this.preview_img = data.preview_img;
      this.config = data.config;
      this.events = data.events;
      this.apis = data.apis;
      this.variables = data.variables || [];
      this.elements = data.elements;
      this.elementsMap = data.elementsMap;
      useDataStore().syncApis(this.apis);
      useVariableStore().syncVariables(this.variables);
      useDataStore().setRequestConfig(this.config?.props || {});
    },

    setApis(apis: Record<string, ApiDefinition>) {
      this.apis = apis;
      useDataStore().syncApis(this.apis);
    },

    upsertApi(api: ApiDefinition) {
      if (!this.apis) this.apis = {};
      this.apis[api.id] = api;
      useDataStore().syncApis(this.apis);
    },

    removeApi(id: string) {
      if (this.apis) delete this.apis[id];
      useDataStore().syncApis(this.apis);
    },

    /** 数据源拖拽排序（左栏 PageInterface）：重建对象保持插入顺序，同步 dataStore 定义 */
    reorderApi(from: number, to: number) {
      if (!this.apis) return;
      const ids = Object.keys(this.apis);
      if (ids.length < 2) return;
      const [id] = ids.splice(from, 1);
      ids.splice(to, 0, id);
      const next: Record<string, ApiDefinition> = {};
      ids.forEach((k) => (next[k] = this.apis![k]));
      this.apis = next;
      useDataStore().syncApis(this.apis);
    },

    setVariables(variables: PageVariable[]) {
      this.variables = variables;
      useVariableStore().syncVariables(this.variables);
    },

    upsertVariable(variable: PageVariable) {
      if (!this.variables) this.variables = [];
      const idx = this.variables.findIndex((v) => v.name === variable.name);
      if (idx >= 0) this.variables[idx] = variable;
      else this.variables.push(variable);
      useVariableStore().syncVariables(this.variables);
    },

    removeVariable(name: string) {
      if (this.variables) this.variables = this.variables.filter((v) => v.name !== name);
      useVariableStore().syncVariables(this.variables);
    },

    /** 变量拖拽排序（左栏 PageVar）：直接 splice 数组，同步 variableStore */
    reorderVariable(from: number, to: number) {
      if (!this.variables || this.variables.length < 2) return;
      const [moved] = this.variables.splice(from, 1);
      this.variables.splice(to, 0, moved);
      useVariableStore().syncVariables(this.variables);
    },

    setPageName(name: string) {
      this.pageName = name;
    },

    setConfigProps(partial: PageConfigProps) {
      this.config.props = { ...this.config.props, ...partial };
      useDataStore().setRequestConfig(this.config.props);
    },
  },
});
