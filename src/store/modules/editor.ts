import { defineStore } from 'pinia';

export const useEditorStore = defineStore('editor', {
  state: () => {
    return {
      pageId: '',
      pageName: '',
      preview_img: '',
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
      this.events = data.events;
      this.apis = data.apis;
      this.elements = data.elements;
      this.elementsMap = data.elementsMap;
    },
  },
});
