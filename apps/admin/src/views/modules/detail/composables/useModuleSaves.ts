import { ref } from 'vue';
import type { Ref } from 'vue';
import { ElMessage } from 'element-plus';
import type { EnvKey, ModuleItem, RequestInterceptors } from '@free-code/types';
import { ENV_KEYS } from '@free-code/types';
import { updateModuleApi } from '@/api';
import type { BasicForm, EnvForm } from '../types';
import { headerValueOf } from '../headerRow';

export interface ModuleSavesOptions {
  moduleId: string;
  detail: Ref<ModuleItem | null>;
  basicForm: BasicForm;
  envForm: Record<EnvKey, EnvForm>;
  interceptorDraft: Ref<RequestInterceptors | null>;
  styleSetIds: Ref<string[]>;
}

/** 模块详情页的写操作：基本信息 / 环境配置 / L1 拦截器 / 关联样式 */
export function useModuleSaves(options: ModuleSavesOptions) {
  const basicSaving = ref(false);
  const envSaving = ref(false);
  const interceptorSaving = ref(false);
  const styleSetSaving = ref(false);

  const saveStyleSets = async () => {
    styleSetSaving.value = true;
    try {
      const updated = await updateModuleApi(options.moduleId, { styleSetIds: options.styleSetIds.value });
      ElMessage.success('关联样式已保存');
      options.detail.value = { ...options.detail.value!, ...updated };
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      styleSetSaving.value = false;
    }
  };

  const saveBasic = async () => {
    if (!options.basicForm.name.trim()) {
      ElMessage.warning('请填写模块名称');
      return;
    }
    basicSaving.value = true;
    try {
      const updated = await updateModuleApi(options.moduleId, {
        name: options.basicForm.name.trim(),
        status: options.basicForm.status,
        description: options.basicForm.description.trim(),
        leader: options.basicForm.leader.trim() || undefined,
        icon: options.basicForm.icon.trim() || undefined,
      });
      ElMessage.success('基本信息已保存');
      options.detail.value = { ...options.detail.value!, ...updated };
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      basicSaving.value = false;
    }
  };

  const saveEnv = async () => {
    envSaving.value = true;
    try {
      const envs: ModuleItem['envs'] = {};
      ENV_KEYS.forEach((envKey) => {
        const env = options.envForm[envKey];
        const headers: Record<string, string> = {};
        env.headerRows.forEach((headerRow) => {
          if (headerRow.key.trim()) headers[headerRow.key.trim()] = headerValueOf(headerRow);
        });
        const block: ModuleItem['envs'][EnvKey] = {
          apiPrefix: env.apiPrefix.trim(),
          baseUrl: env.baseUrl.trim(),
          timeout: env.timeout ?? undefined,
          headers,
        };
        envs[envKey] = block;
      });
      const updated = await updateModuleApi(options.moduleId, { envs });
      ElMessage.success('环境配置已保存');
      options.detail.value = { ...options.detail.value!, ...updated };
    } finally {
      envSaving.value = false;
    }
  };

  /** 模块级 L1 拦截器：与 env 分区解耦，只提交顶层 interceptors */
  const saveInterceptors = async () => {
    interceptorSaving.value = true;
    try {
      // 清空时送 `{}` 而不是 null：`null` 可能被后端当成「不修改」，清不掉已有配置。
      const updated = await updateModuleApi(options.moduleId, {
        interceptors: options.interceptorDraft.value ?? {},
      });
      ElMessage.success('请求拦截器已保存');
      options.detail.value = { ...options.detail.value!, ...updated };
    } finally {
      interceptorSaving.value = false;
    }
  };

  return {
    basicSaving,
    envSaving,
    interceptorSaving,
    styleSetSaving,
    saveBasic,
    saveEnv,
    saveInterceptors,
    saveStyleSets,
  };
}
