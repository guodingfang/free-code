import {
  computed,
  defineAsyncComponent,
  defineComponent,
  getCurrentInstance,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
} from 'vue';
import type { PageInspectorLocatePayload } from '@free-code/page-inspector';
import { useEditorStore, usePageStore } from '@free-code/store';
import BrandSection from './components/BrandSection';
import PageStats from './components/PageStats';
import HeaderActions from './components/HeaderActions';
import PublishDialog from './components/PublishDialog';
import type { DiagnoseTarget } from '@/ai/diagnose/AiDiagnoseAssistant';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';
import { useRuntimeSelfCheck } from '@/runtime-check/useRuntimeSelfCheck';
import { usePageActions } from './usePageActions';
import { headerClass } from './styles';

/** 体检 / AI 弹窗体积大且极少打开：按需加载，避免进入首屏 chunk。 */
const PageInspectorDialog = defineAsyncComponent(() =>
  import('@free-code/page-inspector').then((module) => module.PageInspectorDialog),
);
const AiAssistantDialog = defineAsyncComponent(() => import('@/ai/assistant/AiAssistantDialog'));
const AiDiagnoseAssistant = defineAsyncComponent(() => import('@/ai/diagnose/AiDiagnoseAssistant'));

/**
 * 编辑器顶栏外壳：三段式布局 + 全局快捷键，其余拆成独立组件。
 */
export default defineComponent({
  name: 'EditorHeader',
  setup() {
    const {
      pageId,
      saving,
      publishing,
      publishDialogVisible,
      previewEnvs,
      envPointers,
      latestVersion,
      handleSave,
      openPublishDialog,
      handlePublish,
      handlePreview,
    } = usePageActions();
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    // 样式集目录与画布 / 左栏共用同一个请求缓存，不会额外打接口
    const { styleSets } = useStyleSetCatalog();
    // 弹框开关放 store：画布选中元素的浮动工具条里也有 AI 入口，两边要同步
    const assistantVisible = computed({
      get: () => editorStore.aiAssistantOpen,
      set: (value: boolean) => editorStore.setAiAssistantOpen(value),
    });
    const inspectorVisible = ref(false);
    const diagnoseVisible = ref(false);
    const diagnoseAnchor = ref<HTMLElement | null>(null);
    const diagnoseTarget = ref<DiagnoseTarget>('issues');
    // 运行时自检需要往 app.config.errorHandler 上挂采集器，app 只能从当前组件实例拿
    const runtimeSelfCheck = useRuntimeSelfCheck(getCurrentInstance()?.appContext.app ?? null);

    /** 体检项定位：关掉弹框 → 选中组件 → 滚动到画布可见区域 */
    const handleLocate = (payload: PageInspectorLocatePayload) => {
      inspectorVisible.value = false;
      const elementType = payload.elementType || pageStore.elementsMap[payload.elementId]?.type || '';
      editorStore.setSelectedElement({ id: payload.elementId, type: elementType });
      nextTick(() => {
        const target = document.querySelector(`[data-id="${payload.elementId}"]`);
        if (target instanceof HTMLElement) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        }
      });
    };

    /** AI 诊断贴着体检弹框里的入口展开：保留检查列表，定位时两个一起关掉 */
    const openDiagnose = (target: DiagnoseTarget, event: MouseEvent) => {
      diagnoseTarget.value = target;
      diagnoseAnchor.value = event.currentTarget as HTMLElement;
      diagnoseVisible.value = true;
    };

    const handleDiagnoseLocate = (payload: PageInspectorLocatePayload) => {
      diagnoseVisible.value = false;
      handleLocate(payload);
    };

    /** Ctrl/Cmd + S 保存：焦点在画布或 Monaco 里都生效 */
    const handleKeydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void handleSave();
      }
    };

    onMounted(() => document.addEventListener('keydown', handleKeydown));
    onUnmounted(() => document.removeEventListener('keydown', handleKeydown));

    return () => (
      <>
        {/* 用原生 header 而不是 ElHeader：EP 会给 .el-header 内置 60px 高 / 20px 内边距，
            无层级 CSS 会压过 Tailwind utilities；这里不需要 EP 的任何默认值 */}
        <header data-editor-header class={headerClass}>
          <BrandSection pageId={pageId} onOpenInspector={() => (inspectorVisible.value = true)} />
          <PageStats />
          <HeaderActions
            pageId={pageId}
            saving={saving.value}
            publishing={publishing.value}
            previewEnvs={previewEnvs.value}
            onPreview={handlePreview}
            onSave={handleSave}
            onPublish={openPublishDialog}
            onOpenAssistant={() => (assistantVisible.value = true)}
          />
        </header>
        <PublishDialog
          modelValue={publishDialogVisible.value}
          onUpdate:modelValue={(value: boolean) => (publishDialogVisible.value = value)}
          version={latestVersion.value}
          envPointers={envPointers.value}
          loading={publishing.value}
          onConfirm={handlePublish}
        />
        {assistantVisible.value ? (
          <AiAssistantDialog
            modelValue={assistantVisible.value}
            onUpdate:modelValue={(value: boolean) => (assistantVisible.value = value)}
          />
        ) : null}
        {inspectorVisible.value ? (
          <PageInspectorDialog
            modelValue={inspectorVisible.value}
            page={pageStore}
            styleSets={styleSets.value.length ? styleSets.value : undefined}
            runtimeEnv={runtimeSelfCheck.env.value}
            runtimeReport={runtimeSelfCheck.report.value}
            runtimeRunning={runtimeSelfCheck.running.value}
            runtimeError={runtimeSelfCheck.errorMessage.value}
            runtimeProgress={runtimeSelfCheck.progress.value}
            onUpdate:modelValue={(value: boolean) => (inspectorVisible.value = value)}
            onLocate={handleLocate}
            onRun-runtime={runtimeSelfCheck.run}
            onAi-diagnose={openDiagnose}
          />
        ) : null}
        {diagnoseVisible.value ? (
          <AiDiagnoseAssistant
            modelValue={diagnoseVisible.value}
            target={diagnoseTarget.value}
            anchor={diagnoseAnchor.value}
            page={pageStore}
            styleSets={styleSets.value.length ? styleSets.value : undefined}
            runtimeReport={runtimeSelfCheck.report.value}
            onUpdate:modelValue={(value: boolean) => (diagnoseVisible.value = value)}
            onLocate={handleDiagnoseLocate}
          />
        ) : null}
      </>
    );
  },
});
