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

    /** 自动补的模板（不是用户内容）：写回 formData 时不要把它一并落库 */
    let autoScopeCss = '';

    // 面板是就地改 formData 的：必须复制一份再回填，否则用户改样式会直接写 store 对象，
    // 既不进撤销历史，也让人分不清「本地未保存」和「已落库」
    const cloneFormData = (source?: CSSProperties): CSSProperties => ({ ...(source || {}) });

    watch(
      () => editorStore.selectedElement,
      () => {
        const placeholder = `/* 请在此处添加样式*/\n.${editorStore.selectedElement?.id} {\n\n}`;
        if (editorStore.selectedElement?.id) {
          const storedCss = editorStore.selectElementMap?.config.scopeCss || '';
          componentStyle.scopeCss = storedCss || placeholder;
          autoScopeCss = storedCss ? '' : placeholder;
          componentStyle.formData = cloneFormData(editorStore.selectElementMap?.config.scopeStyle);
        } else {
          const storedCss = pageStore.config.scopeCss || '';
          componentStyle.scopeCss = storedCss || '/* 请在此处添加样式*/\n.freeCode {\n\n}';
          autoScopeCss = storedCss ? '' : componentStyle.scopeCss;
          componentStyle.formData = cloneFormData(pageStore.config.scopeStyle);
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
      () => {
        const targetId = editorStore.selectedElement?.id || '';
        const storedStyle =
          (targetId ? editorStore.selectElementMap?.config.scopeStyle : pageStore.config.scopeStyle) || {};
        // 选中回填也会触发一次深 watcher：与已存值一致说明不是用户编辑，
        // 不拦下来会让「单纯点一下组件」也产生一条历史记录
        if (JSON.stringify(storedStyle) === JSON.stringify(componentStyle.formData)) return;
        const cssToPersist = componentStyle.scopeCss === autoScopeCss ? '' : componentStyle.scopeCss;
        syncStyle(editorStore, pageStore, cssToPersist, componentStyle.formData);
      },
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
