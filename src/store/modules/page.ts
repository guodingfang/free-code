import { defineStore } from 'pinia';
import { ComponentType, ApiType, EventType, ComItemType } from '@/packages/types';
import type { CSSProperties } from 'vue';

export interface PageState {
  pageId: string;
  pageName: string;
  preview_img: string;
  // 页面配置数据
  config: {
    props: any;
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
  apis?: { [key: string]: ApiType };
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
      this.elements = data.elements;
      this.elementsMap = data.elementsMap;
    },
  },
});
