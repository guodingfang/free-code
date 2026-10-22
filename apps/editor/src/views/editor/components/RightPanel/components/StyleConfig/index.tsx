import { ElScrollbar } from 'element-plus';
import { CSSProperties, defineComponent, onUnmounted, reactive, watch } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
import { parseStyle } from '@free-code/utils';
import StyleRender from './Render';
import StyleSetSelector from './StyleSetSelector';
import EffectConfig from './EffectConfig';

const syncStyle = (
  editorStore: ReturnType<typeof useEditorStore>,
  pageStore: ReturnType<typeof usePageStore>,
  scopeCss: string,
  formData: CSSProperties,
) => {
  const targetId = editorStore.selectedElement?.id;
  const cssObject = parseStyle(scopeCss);
  if (targetId) {
    editorStore.editElementStyle({
      scopeCss,
      scopeStyle: { ...formData },
      style: { ...formData, ...cssObject },
    });
  } else {
    pageStore.setPageStyle({
      scopeCss,
      scopeStyle: { ...formData },
      style: { ...formData, ...cssObject },
    });
  }
};

export default defineComponent({
  setup() {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const componentStyle = reactive<{
      scopeCss: string;
      formData: CSSProperties;
    }>({
      scopeCss: '/* 请在此处添加样式*/\n.freeCode{\n\n}',
      formData: {},
    });

    /**
     * 最近一次与 store 对齐过的 scopeCss。
     * 选中变化时本地会先填模板（未配置过的组件显示空规则），它不是用户编辑，
     * 用它吃掉这次回写，避免单纯点选组件就把空模板写进页面数据。
     */
    let syncedCss = '';

    watch(
      () => editorStore.selectedElement,
      () => {
        if (editorStore.selectedElement?.id) {
          componentStyle.scopeCss =
            editorStore.selectElementMap?.config.scopeCss ||
            `/* 请在此处添加样式*/\n.${editorStore.selectedElement?.id} {\n\n}`;
          componentStyle.formData = editorStore.selectElementMap?.config.scopeStyle || {};
        } else {
          componentStyle.scopeCss = pageStore.config.scopeCss || '/* 请在此处添加样式*/\n.freeCode {\n\n}';
          componentStyle.formData = pageStore.config.scopeStyle || {};
        }
        syncedCss = componentStyle.scopeCss;
      },
      {
        immediate: true,
      },
    );

    // 样式面板改动的即时写回（每个控件改动都同步到画布）
    watch(
      () => componentStyle.formData,
      () => syncStyle(editorStore, pageStore, componentStyle.scopeCss, componentStyle.formData),
      { deep: true },
    );

    /**
     * 自定义 CSS 的写回：防抖后与 formData 一起 merge 成 style。
     * - 只写「确实和已存值不同」的情况，选中切换时不会把 A 的 CSS 写给 B；
     * - 防抖避免 Monaco 每次按键都重算一次整页样式。
     */
    let scopeTimer: ReturnType<typeof setTimeout> | null = null;
    watch(
      () => componentStyle.scopeCss,
      (value) => {
        if (value === syncedCss) return;
        const targetId = editorStore.selectedElement?.id || '';
        const stored = targetId ? editorStore.selectElementMap?.config.scopeCss : pageStore.config.scopeCss;
        if (value === stored) {
          syncedCss = value;
          return;
        }
        if (scopeTimer) clearTimeout(scopeTimer);
        scopeTimer = setTimeout(() => {
          // 防抖窗口内切换了选中对象：放弃这次写回，避免串到别的组件
          if ((editorStore.selectedElement?.id || '') !== targetId) return;
          syncStyle(editorStore, pageStore, value, componentStyle.formData);
          syncedCss = value;
        }, 300);
      },
    );

    onUnmounted(() => {
      if (scopeTimer) clearTimeout(scopeTimer);
    });

    return () => (
      <ElScrollbar class="h-full">
        {editorStore.selectedElement?.id && <StyleSetSelector />}
        <StyleRender
          scopeCss={componentStyle.scopeCss}
          onUpdateScopeCss={(value: string) => {
            componentStyle.scopeCss = value;
          }}
          formData={componentStyle.formData}
        />
        {editorStore.selectedElement?.id && <EffectConfig />}
      </ElScrollbar>
    );
  },
});
