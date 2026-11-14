import { computed, defineComponent } from 'vue';
import { ElMessageBox, ElScrollbar } from 'element-plus';
import { AppWindow, Layers, PanelRightOpen, Pencil, Plus, Trash2 } from '@free-code/icons';
import { useEditorStore, usePageStore, useVariableStore } from '@free-code/store';
import { Button, IconButton, PanelEmpty, PanelToolbar } from '@free-code/ui';
import type { PageOverlay } from '@free-code/types';
import { cn } from '@/utils/cn';
import { moduleHeaderClass } from '../../../../styles/editorUi';

function countNodes(list: PageOverlay['elements'] = []): number {
  return list.reduce(
    (count, item) =>
      count +
      1 +
      countNodes(item.elements || []) +
      (item.slots || []).reduce((slotCount, slot) => slotCount + countNodes(slot.elements || []), 0),
    0,
  );
}

/** 页面层列表：主页面 + 独立弹框/抽屉层；切换层就是切编辑器画布目标。 */
export default defineComponent({
  name: 'PageLayers',
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const variableStore = useVariableStore();
    const overlays = computed(() => pageStore.overlays || []);

    const selectLayer = (layerId: string | null) => {
      pageStore.switchLayer(layerId);
      editorStore.setSelectedElement(layerId ? { id: layerId, type: 'Overlay' } : null);
      editorStore.schemaRevision += 1;
    };

    const createLayer = (kind: 'modal' | 'drawer') => {
      const overlay = pageStore.createOverlay(kind);
      editorStore.setSelectedElement({ id: overlay.id, type: 'Overlay' });
      editorStore.schemaRevision += 1;
    };

    const removeLayer = async (overlayId: string) => {
      const overlay = overlays.value.find((item) => item.id === overlayId);
      if (!overlay) return;
      try {
        await ElMessageBox.confirm(`确定删除「${overlay.name}」吗？层内组件会一起删除。`, '删除弹框层', {
          type: 'warning',
        });
      } catch {
        return;
      }
      const wasActive = pageStore.activeLayerId === overlayId;
      pageStore.removeOverlay(overlayId);
      if (wasActive) editorStore.setSelectedElement(null);
      editorStore.schemaRevision += 1;
    };

    const renameLayer = async (overlayId: string) => {
      const overlay = overlays.value.find((item) => item.id === overlayId);
      if (!overlay) return;
      try {
        const { value } = await ElMessageBox.prompt('输入新的层名称', '重命名层', {
          inputValue: overlay.name,
          inputPattern: /\S+/,
          inputErrorMessage: '层名称不能为空',
          confirmButtonText: '保存',
          cancelButtonText: '取消',
        });
        const name = String(value || '').trim();
        if (!name || name === overlay.name) return;
        pageStore.updateOverlay(overlayId, { name });
        editorStore.schemaRevision += 1;
      } catch {
        // 取消重命名
      }
    };

    const isVisible = (overlay: PageOverlay) => Boolean(variableStore.values[overlay.visibleVar]);
    const isActive = (layerId: string | null) => pageStore.activeLayerId === layerId;

    const cardClass = (active: boolean) =>
      cn(
        'group relative overflow-hidden rounded-xl border bg-background-white px-3 py-2.5 text-left transition-[border-color,background-color,box-shadow] duration-150',
        active
          ? 'border-primary/45 bg-primary/[0.06] shadow-token-sm'
          : 'border-border-light hover:border-primary/25 hover:bg-background-subtle/60',
      );

    const iconWrapClass = (active: boolean, kind: 'page' | 'modal' | 'drawer') =>
      cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-150',
        active
          ? 'bg-primary/10 text-primary'
          : kind === 'drawer'
            ? 'bg-warning/10 text-warning'
            : 'bg-background-subtle text-foreground-secondary group-hover:text-foreground',
      );

    return () => (
      <div class="flex h-full flex-col">
        <PanelToolbar class={moduleHeaderClass}>
          <Button type="primary" size="small" onClick={() => createLayer('modal')}>
            <Plus size={13} class="mr-1" />
            新建弹框
          </Button>
          <Button size="small" onClick={() => createLayer('drawer')}>
            <Plus size={13} class="mr-1" />
            新建抽屉
          </Button>
        </PanelToolbar>

        <ElScrollbar class="flex-1 min-h-0">
          <div class="flex flex-col gap-2 px-2.5 py-2.5">
            <div class={cardClass(!pageStore.activeLayerId)} onClick={() => selectLayer(null)}>
              <div class="flex items-center gap-2.5">
                <span class={iconWrapClass(!pageStore.activeLayerId, 'page')}>
                  <Layers size={15} />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[12.5px] font-medium text-foreground">主页面</span>
                  <span class="mt-0.5 block truncate text-[10.5px] text-foreground-disabled">
                    {pageStore.pageName || '页面画布'}
                  </span>
                </span>
                {!pageStore.activeLayerId ? (
                  <span class="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">当前</span>
                ) : null}
              </div>
            </div>

            {overlays.value.length ? (
              overlays.value.map((overlay) => {
                const active = isActive(overlay.id);
                const open = isVisible(overlay);
                return (
                  <div
                    key={overlay.id}
                    class={cardClass(active)}
                    onClick={() => selectLayer(overlay.id)}
                    title={`${overlay.name} · ${overlay.visibleVar}`}
                  >
                    <div class="flex items-start gap-2.5">
                      <span class={iconWrapClass(active, overlay.kind)}>
                        {overlay.kind === 'drawer' ? <PanelRightOpen size={15} /> : <AppWindow size={15} />}
                      </span>
                      <span class="min-w-0 flex-1">
                        <span class="flex items-center gap-1.5">
                          <span class="truncate text-[12.5px] font-medium text-foreground">{overlay.name}</span>
                          <span
                            class={cn(
                              'shrink-0 rounded px-1 py-px text-[9.5px] leading-3.5',
                              overlay.kind === 'drawer' ? 'bg-warning/10 text-warning' : 'bg-primary/10 text-primary',
                            )}
                          >
                            {overlay.kind === 'drawer' ? '抽屉' : '弹框'}
                          </span>
                        </span>
                        <span class="mt-1 flex min-w-0 items-center gap-1.5 text-[10px] text-foreground-disabled">
                          <span class="truncate font-mono">{overlay.visibleVar}</span>
                          <span class="shrink-0">z{overlay.zIndex}</span>
                          <span class="shrink-0">{countNodes(overlay.elements)} 组件</span>
                        </span>
                      </span>
                      <span
                        class={cn(
                          'mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px]',
                          open ? 'bg-success/10 text-success' : 'bg-background-subtle text-foreground-disabled',
                        )}
                      >
                        <span class={cn('size-1.5 rounded-full', open ? 'bg-success' : 'bg-foreground-disabled/60')} />
                        {open ? '打开中' : '已关闭'}
                      </span>
                    </div>

                    <div
                      class={cn(
                        'mt-2 flex items-center justify-end gap-1 transition-opacity duration-150',
                        active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
                      )}
                    >
                      <IconButton
                        size={20}
                        tip="重命名层"
                        label={`重命名 ${overlay.name}`}
                        onClick={(event: MouseEvent) => {
                          event.stopPropagation();
                          void renameLayer(overlay.id);
                        }}
                      >
                        <Pencil size={13} />
                      </IconButton>
                      <IconButton
                        size={20}
                        tip="删除层"
                        label={`删除 ${overlay.name}`}
                        onClick={(event: MouseEvent) => {
                          event.stopPropagation();
                          void removeLayer(overlay.id);
                        }}
                      >
                        <Trash2 size={13} class="text-foreground-disabled hover:text-danger" />
                      </IconButton>
                    </div>
                  </div>
                );
              })
            ) : (
              <PanelEmpty
                icon="lucide:app-window"
                title="还没有弹框层"
                hint="点上方「新建弹框」或「新建抽屉」，在独立画布中搭建内容"
              />
            )}
          </div>
        </ElScrollbar>
      </div>
    );
  },
});
