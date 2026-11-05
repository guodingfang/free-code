import { computed, onMounted, ref } from 'vue';
import type { ModuleItem } from '@free-code/types';
import { getModuleListApi } from '@/api';

/** 列表页筛选用的模块下拉：各页只需要一次全量模块，失败交给提示拦截器 */
export const useModuleOptions = () => {
  const modules = ref<ModuleItem[]>([]);

  const loadModules = async () => {
    try {
      const { list } = await getModuleListApi({ page: 1, pageSize: 100 });
      modules.value = list;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const options = computed(() => modules.value.map((module) => ({ label: module.name, value: module.id })));

  const moduleName = (id?: string | null, fallback = '—'): string =>
    id ? modules.value.find((module) => module.id === id)?.name || id : fallback;

  onMounted(loadModules);

  return { modules, options, moduleName, loadModules };
};
