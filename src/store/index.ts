import { createPinia } from 'pinia';
import { usePageStore } from './modules/page';
import { useEditorStore } from './modules/editor';

const store = createPinia();
export { usePageStore, useEditorStore };
export default store;
