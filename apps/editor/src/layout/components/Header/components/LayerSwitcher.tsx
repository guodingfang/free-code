import { computed, defineComponent } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElTooltip } from 'element-plus';
import { AppWindow, ChevronDown, Layers, PanelRightOpen } from '@free-code/icons';
import { useEditorStore, usePageStore, useVariableStore } from '@free-code/store';
import { cn } from '@/utils/cn';
import { LEFT_PANEL_TABS } from '@/config/leftPanel';

const shellClass = 'flex items-center p-0.75 rounded-lg bg-background-subtle border border-border-light';

/** 固定宽度：切换主页面 / 弹框层时触发器内容（层名、类型标签）变化不能推挤顶栏 */
const triggerClass =
  'inline-flex items-center gap-1.5 w-40 h-6.5 px-2.5 border-none rounded-md bg-transparent font-[inherit] text-[12px] whitespace-nowrap cursor-pointer transition-[background-color,color] duration-150 hover:bg-background-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus';

/** 处于弹框层时用主色提示：避免「以为在改主页面」 */
const triggerActiveClass = 'bg-background-white text-primary shadow-token-sm hover:text-primary';

const itemClass = 'flex items-center gap-2 min-w-40';

const itemNameClass = 'min-w-0 flex-1 truncate';

const kindTagClass = 'shrink-0 rounded px-1 py-px text-[9.5px] leading-3.5';

const MAIN_COMMAND = '__main__';
const MANAGE_COMMAND = '__manage__';

/**
 * 顶栏页面层切换：主页面 ⇄ 弹框 / 抽屉层，不用先切到左栏「页面层」Tab。
 * 只有存在弹框层时出现；切换语义与左栏列表完全一致（切画布目标 + 选中该层）。
 */
export default defineComponent({
  name: 'HeaderLayerSwitcher',
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const variableStore = useVariableStore();

    const overlays = computed(() => pageStore.overlays || []);
    const activeOverlay = computed(
      () => overlays.value.find((overlay) => overlay.id === pageStore.activeLayerId) || null,
    );
    const inLayer = computed(() => Boolean(activeOverlay.value));

    const selectLayer = (layerId: string | null) => {
      pageStore.switchLayer(layerId);
      editorStore.setSelectedElement(layerId ? { id: layerId, type: 'Overlay' } : null);
      editorStore.schemaRevision += 1;
    };

    const handleCommand = (command: string) => {
      if (command === MANAGE_COMMAND) {
        editorStore.openLeftPanel(LEFT_PANEL_TABS.layers);
        return;
      }
      selectLayer(command === MAIN_COMMAND ? null : command);
    };

    const renderTrigger = () => (
      <button type="button" class={cn(triggerClass, inLayer.value && triggerActiveClass)}>
        <Layers size={14} class="shrink-0" />
        <span class="min-w-0 flex-1 truncate text-left" title={activeOverlay.value?.name || '主页面'}>
          {activeOverlay.value?.name || '主页面'}
        </span>
        {/* 主页面时占位不显示：标签出现 / 消失不能改变触发器宽度 */}
        <span
          class={cn(
            kindTagClass,
            'shrink-0',
            activeOverlay.value?.kind === 'drawer' ? 'bg-warning/10 text-warning' : 'bg-primary/10 text-primary',
            !activeOverlay.value && 'invisible',
          )}
        >
          {activeOverlay.value?.kind === 'drawer' ? '抽屉' : '弹框'}
        </span>
        <ChevronDown size={12} class="shrink-0" />
      </button>
    );

    return () => {
      if (!overlays.value.length) return null;
      return (
        <div class={shellClass}>
          <ElTooltip content="切换编辑对象：主页面 / 弹框层" placement="bottom" show-after={200}>
            <ElDropdown trigger="click" onCommand={handleCommand}>
              {{
                default: renderTrigger,
                dropdown: () => (
                  <ElDropdownMenu>
                    <ElDropdownItem command={MAIN_COMMAND} class={!inLayer.value ? 'is-active' : ''}>
                      <span class={itemClass}>
                        <Layers size={13} class="shrink-0" />
                        <span class={itemNameClass}>主页面</span>
                        <span class="shrink-0 text-[10px] text-foreground-disabled">画布</span>
                      </span>
                    </ElDropdownItem>
                    {overlays.value.map((overlay) => {
                      const active = overlay.id === pageStore.activeLayerId;
                      const open = Boolean(variableStore.values[overlay.visibleVar]);
                      return (
                        <ElDropdownItem key={overlay.id} command={overlay.id} divided class={active ? 'is-active' : ''}>
                          <span class={itemClass} title={`${overlay.name} · ${overlay.visibleVar}`}>
                            {overlay.kind === 'drawer' ? (
                              <PanelRightOpen size={13} class="shrink-0" />
                            ) : (
                              <AppWindow size={13} class="shrink-0" />
                            )}
                            <span class={cn(itemNameClass, active ? 'text-primary font-medium' : '')}>
                              {overlay.name}
                            </span>
                            <span
                              class={cn(
                                'shrink-0 size-1.5 rounded-full',
                                open ? 'bg-success' : 'bg-foreground-disabled/60',
                              )}
                              title={open ? '当前显示中' : '当前已关闭'}
                            />
                            <span
                              class={cn(
                                kindTagClass,
                                overlay.kind === 'drawer' ? 'bg-warning/10 text-warning' : 'bg-primary/10 text-primary',
                              )}
                            >
                              {overlay.kind === 'drawer' ? '抽屉' : '弹框'}
                            </span>
                          </span>
                        </ElDropdownItem>
                      );
                    })}
                    <ElDropdownItem command={MANAGE_COMMAND} divided>
                      <span class={itemClass}>
                        <span class={itemNameClass}>管理页面层…</span>
                      </span>
                    </ElDropdownItem>
                  </ElDropdownMenu>
                ),
              }}
            </ElDropdown>
          </ElTooltip>
        </div>
      );
    };
  },
});
