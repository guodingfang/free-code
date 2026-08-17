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

    setPageName(name: string) {
      this.pageName = name;
    },

    setConfigProps(partial: PageConfigProps) {
      this.config.props = { ...this.config.props, ...partial };
      useDataStore().setRequestConfig(this.config.props);
    },
  },
});
