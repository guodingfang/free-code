import { computed, shallowRef, watch } from 'vue';
import type { App } from 'vue';
import { buildRuntimeSelfCheckPreflight, DEFAULT_RUNTIME_SELF_CHECK_OPTIONS } from '@free-code/page-inspector';
import type { RuntimeSelfCheckReport, RuntimeSelfCheckRunOptions } from '@free-code/page-inspector';
import { resolveActiveEnv, useDataStore, useEditorStore, usePageStore } from '@free-code/store';
import { confirmRuntimeSelfCheck } from './confirm';
import { runRuntimeSelfCheck } from './runRuntimeSelfCheck';

/**
 * 运行时自检的编辑器侧入口：确认 → 运行 → 保存报告。
 *
 * 报告用 `shallowRef`：它只整体替换、不需要深层响应式（里面是几百条普通对象）。
 */
export function useRuntimeSelfCheck(app: App | null | undefined) {
  const pageStore = usePageStore();
  const dataStore = useDataStore();
  const editorStore = useEditorStore();

  const report = shallowRef<RuntimeSelfCheckReport | null>(null);
  const errorMessage = shallowRef('');
  const running = computed(() => editorStore.runtimeSelfCheckRunning);
  const progress = computed(() => editorStore.runtimeSelfCheckProgress);
  const env = computed(() => resolveActiveEnv(dataStore.requestConfig.env));

  /** 运行页签传来的口径（是否演练事件 / 是否发写请求） */
  const run = async (options: RuntimeSelfCheckRunOptions = DEFAULT_RUNTIME_SELF_CHECK_OPTIONS) => {
    if (running.value) return;
    if (!app) {
      errorMessage.value = '编辑器尚未就绪，无法启动自检';
      return;
    }

    const preflight = buildRuntimeSelfCheckPreflight(pageStore, env.value, dataStore.definitions);
    const confirmed = await confirmRuntimeSelfCheck(preflight, options);
    if (!confirmed) return;

    errorMessage.value = '';
    try {
      report.value = await runRuntimeSelfCheck(app, options);
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : String(error);
    }
  };

  const reset = () => {
    report.value = null;
    errorMessage.value = '';
  };

  // 切页后旧报告不再对应当前页面
  watch(
    () => pageStore.pageId,
    () => reset(),
  );

  return { report, errorMessage, running, progress, env, run, reset };
}
