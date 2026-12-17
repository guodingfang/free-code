import { computed, defineAsyncComponent, defineComponent, PropType, watchEffect } from 'vue';
import type {
  ComItemType,
  ComponentEntryType,
  ApiDefinition,
  ModuleItem,
  PageOverlay,
  PageVariable,
  PageDictRef,
  PageConfigProps,
  StyleSet,
  StyleSetMode,
} from '@free-code/types';
import { FreeRender } from '@free-code/components/core';
import type { ComponentLoader, ComponentConfig } from '@free-code/components/core';
import { ThemeProvider } from '@free-code/ui/src/Themes/ThemeProvider';
import { usePageStore, useDictStore } from '@free-code/store';
import { useRuntimeSort } from './runtime-sort/useRuntimeSort';
import { useRuntimeMock } from './runtime-mock/useRuntimeMock';
import { collectLayoutIds } from './runtime-sort/layout';
import OverlayHost from './OverlayHost';

// 关闭的页面不加载抽屉：入口只有开启排序的页面才需要
const RuntimeSortDock = defineAsyncComponent(() => import('./runtime-sort/RuntimeSortDock'));

export default defineComponent({
  props: {
    elements: { type: Array as PropType<ComItemType[]>, default: () => [] },
    elementsMap: { type: Object as PropType<Record<string, ComponentEntryType>>, default: () => ({}) },
    overlays: { type: Array as PropType<PageOverlay[]>, default: () => [] },
    registry: {
      type: Object as PropType<
        Partial<{ components: Record<string, ComponentLoader>; configs: Record<string, ComponentConfig> }>
      >,
      default: () => ({}),
    },
    apis: { type: Object as PropType<Record<string, ApiDefinition>>, default: () => ({}) },
    variables: { type: Array as PropType<PageVariable[]>, default: () => [] },
    dicts: { type: Array as PropType<PageDictRef[]>, default: () => [] },
    config: {
      type: Object as PropType<{ props?: PageConfigProps } & Record<string, any>>,
      default: () => ({}),
    },
    module: { type: Object as PropType<ModuleItem | null>, default: null },
    styleSets: { type: Array as PropType<StyleSet[]>, default: undefined },
    styleSetIds: { type: Array as PropType<string[]>, default: undefined },
    mode: { type: String as PropType<StyleSetMode>, default: undefined },
    baseTokens: { type: Object as PropType<Partial<Record<string, string>>>, default: undefined },
    applyThemeToRoot: { type: Boolean, default: true },
    effectsEnabled: { type: Boolean, default: true },
    /** 页面身份 + 环境拼成本地覆盖的存储 key；缺 pageId 时只做内存调整 */
    pageId: { type: String, default: undefined },
    pageEnv: { type: String, default: undefined },
  },
  setup(props) {
    const pageStore = usePageStore();
    const runtimeSort = useRuntimeSort({
      get elements() {
        return props.elements;
      },
      get elementsMap() {
        return props.elementsMap;
      },
      get config() {
        return props.config;
      },
      get pageId() {
        return props.pageId;
      },
      get pageEnv() {
        return props.pageEnv;
      },
      get registry() {
        return props.registry;
      },
    });
    if (props.module?.id) pageStore.setModuleContext(String(props.module.id), props.module);
    pageStore.setConfigProps(props.config?.props || {});
    if (props.variables.length) pageStore.setVariables(props.variables);
    if (Object.keys(props.apis).length) pageStore.setApis(props.apis);
    if (props.dicts.length) {
      void useDictStore().resolveReferences(props.dicts);
    }
    const runtimeMock = useRuntimeMock({
      get config() {
        return props.config;
      },
      get pageId() {
        return props.pageId;
      },
      get pageEnv() {
        return props.pageEnv;
      },
      get apis() {
        return pageStore.apis || {};
      },
      get elementsMap() {
        return props.elementsMap;
      },
    });
    watchEffect(() => {
      pageStore.setElements(runtimeSort.layoutElements.value, runtimeSort.layoutElementsMap.value);
    });

    /**
     * 可选中集合 = 当前（已应用覆盖、已剔除隐藏）树里的节点。
     * 隐藏项不在 DOM 里，所以只能从面板恢复，不能靠点画布找回。
     */
    const selectableIds = computed(() => new Set(collectLayoutIds(runtimeSort.layoutElements.value)));

    const typeOf = (id: string) => props.elementsMap?.[id]?.type || '';

    /** 取组件当前的 props（已被内部覆盖应用过，所以面板看到的是访客当前所见） */
    /**
     * 面板展示用的 props：**脚本产出**（不含访客覆盖）。
     *
     * 直接读 `config.props` 是脚本的输入，脚本启用时会与画面对不上；
     * 访客覆盖由面板自己按下标叠上去，这里再应用一遍会双重排序。
     */
    const propsOf = (id: string) => runtimeSort.scriptedPropsOf(id);

    const nameOf = (id: string) => {
      const entry = props.elementsMap?.[id];
      if (!entry) return id;
      return entry.name || entry.type || id;
    };

    /** 与执行上下移共用同一份边界判定，避免出现「按钮可点但没反应」 */
    const canMoveUp = (id: string) => runtimeSort.canMoveByOffset(id, -1);
    const canMoveDown = (id: string) => runtimeSort.canMoveByOffset(id, 1);

    const renderThemeScope = (styleSetId: string, content: any, key: any) => (
      <ThemeProvider key={key} styleSetIds={[styleSetId]}>
        {content}
      </ThemeProvider>
    );

    return () => (
      <ThemeProvider
        mode={props.mode}
        styleSets={props.styleSets}
        styleSetIds={props.styleSetIds}
        tokens={props.baseTokens}
        applyToRoot={props.applyThemeToRoot}
      >
        <FreeRender
          elements={runtimeSort.layoutElements.value}
          elementsMap={runtimeSort.layoutElementsMap.value}
          registry={props.registry}
          effectsEnabled={props.effectsEnabled}
          renderThemeScope={renderThemeScope}
          displayOverrideOf={runtimeSort.displayOverrideOf}
        />
        <OverlayHost
          overlays={props.overlays}
          registry={props.registry}
          effectsEnabled={props.effectsEnabled}
          renderThemeScope={renderThemeScope}
        />
        {runtimeSort.enabled.value || runtimeMock.allowed.value ? (
          <RuntimeSortDock
            key={`${props.pageId ?? ''}:${props.pageEnv ?? ''}`}
            layoutEnabled={runtimeSort.enabled.value}
            mockEnabled={runtimeMock.allowed.value}
            mockApis={runtimeMock.apiOptions.value}
            mockStatus={runtimeMock.status.value}
            onToggleMockApi={(apiId: string) => runtimeMock.toggleApi(apiId)}
            allMocked={runtimeMock.allMocked.value}
            onToggleAllMock={() => runtimeMock.toggleAll()}
            status={runtimeSort.status.value}
            canUndo={runtimeSort.canUndo.value}
            hasOverride={runtimeSort.hasOverride.value}
            hiddenItems={runtimeSort.hiddenItems.value}
            selectableIds={selectableIds.value}
            nameOf={nameOf}
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
            onMoveUp={(id: string) => void runtimeSort.moveByOffset(id, -1)}
            onMoveDown={(id: string) => void runtimeSort.moveByOffset(id, 1)}
            onHide={(id: string) => runtimeSort.toggleHidden(id)}
            typeOf={typeOf}
            propsOf={propsOf}
            chartOverrideOf={(id: string) => runtimeSort.propOverrides.value.chart[id]}
            tableOverrideOf={(id: string) => runtimeSort.propOverrides.value.table[id]}
            onChartOrder={(id: string, gridIndex: number, order: number[]) =>
              runtimeSort.setChartSeriesOrder(id, gridIndex, order)
            }
            onChartGroupOrder={(id: string, order: number[]) => runtimeSort.setChartGroupOrderByIndex(id, order)}
            propListOverrideOf={(id: string, listKey: string) => runtimeSort.propOverrides.value.lists?.[id]?.[listKey]}
            onPropListOrder={(id: string, listKey: string, order: number[]) =>
              runtimeSort.setPropListOrder(id, listKey, order)
            }
            onPropListHidden={(id: string, listKey: string, hidden: number[]) =>
              runtimeSort.setPropListHidden(id, listKey, hidden)
            }
            onChartHidden={(id: string, gridIndex: number, hidden: number[]) =>
              runtimeSort.setChartSeriesHidden(id, gridIndex, hidden)
            }
            onTableOrder={(id: string, order: number[]) => runtimeSort.setTableColumnOrder(id, order)}
            onTableHidden={(id: string, hidden: number[]) => runtimeSort.setTableColumnHidden(id, hidden)}
            onTableFixed={(id: string, index: number, side: 'left' | 'right' | '') =>
              runtimeSort.setTableColumnFixed(id, index, side)
            }
            onShow={(id: string) => runtimeSort.showHidden(id)}
            onShowAll={() => runtimeSort.showAllHidden()}
            undo={runtimeSort.undo}
            reset={runtimeSort.reset}
          />
        ) : null}
      </ThemeProvider>
    );
  },
});
