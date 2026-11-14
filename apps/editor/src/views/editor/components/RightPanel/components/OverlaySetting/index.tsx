import { computed, defineComponent } from 'vue';
import {
  ElDescriptions,
  ElDescriptionsItem,
  ElInput,
  ElInputNumber,
  ElOption,
  ElScrollbar,
  ElSelect,
  ElSwitch,
  ElTag,
} from 'element-plus';
import type { PageOverlayConfig } from '@free-code/types';
import { usePageStore } from '@free-code/store';
import { PanelEmpty, SectionTitle } from '@free-code/ui';

const sectionClass = 'flex flex-col gap-3';
const fieldClass = 'flex flex-col gap-1.5';
const labelClass = 'text-[12px] leading-4 text-foreground-secondary';
const hintClass = 'text-[11px] leading-4 text-foreground-disabled';
const switchRowClass = 'flex items-start justify-between gap-3 text-[12px] text-foreground-secondary';

/** 弹框/抽屉层的基本配置；层内组件仍然走普通属性面板。 */
export default defineComponent({
  name: 'OverlaySetting',
  setup() {
    const pageStore = usePageStore();
    const overlay = computed(() => pageStore.overlays.find((item) => item.id === pageStore.activeLayerId) ?? null);
    const update = (patch: Record<string, any>) => {
      if (!overlay.value) return;
      pageStore.updateOverlay(overlay.value.id, patch);
    };
    const updateConfig = (patch: Partial<PageOverlayConfig>) => {
      if (!overlay.value) return;
      pageStore.updateOverlay(overlay.value.id, { config: patch });
    };

    return () => {
      const current = overlay.value;
      if (!current) {
        return (
          <PanelEmpty icon="lucide:app-window" title="未选中弹框层" hint="在左侧「页面层」选择一个弹框或抽屉后配置" />
        );
      }

      const isDrawer = current.kind === 'drawer';
      return (
        <ElScrollbar class="h-full">
          <div class="flex flex-col gap-5 px-4 pt-3 pb-5">
            <section class={sectionClass}>
              <SectionTitle>层信息</SectionTitle>
              <ElDescriptions column={1} border size="small">
                <ElDescriptionsItem label="层类型">
                  <ElTag
                    size="small"
                    class={
                      isDrawer
                        ? 'border-warning/20 bg-warning/10! text-warning'
                        : 'border-primary/20 bg-primary/10! text-primary'
                    }
                  >
                    {isDrawer ? '抽屉' : '弹框'}
                  </ElTag>
                </ElDescriptionsItem>
                <ElDescriptionsItem label="可见变量">
                  <span class="font-mono text-[11px]">{current.visibleVar}</span>
                </ElDescriptionsItem>
              </ElDescriptions>

              <label class={fieldClass}>
                <span class={labelClass}>层名称</span>
                <ElInput
                  modelValue={current.name}
                  placeholder="如：新增客户"
                  onUpdate:modelValue={(value: string) => update({ name: value })}
                />
                <span class={hintClass}>只用于编辑器层列表，不展示在弹框里</span>
              </label>

              <label class={fieldClass}>
                <span class={labelClass}>{isDrawer ? '抽屉标题' : '弹框标题'}</span>
                <ElInput
                  modelValue={current.title}
                  placeholder={isDrawer ? '抽屉标题' : '弹框标题'}
                  onUpdate:modelValue={(value: string) => update({ title: value })}
                />
              </label>

              <label class={fieldClass}>
                <span class={labelClass}>层级 zIndex</span>
                <ElInputNumber
                  class="w-full"
                  controls-position="right"
                  min={0}
                  modelValue={current.zIndex}
                  onUpdate:modelValue={(value: number | undefined) => update({ zIndex: Number(value) || 0 })}
                />
                <span class={hintClass}>值越大越靠上；多个弹框同时打开时决定遮挡关系</span>
              </label>

              <label class={fieldClass}>
                <span class={labelClass}>{isDrawer ? '抽屉尺寸' : '弹框宽度'}</span>
                <ElInput
                  modelValue={isDrawer ? current.height || '' : current.width || ''}
                  placeholder={isDrawer ? '480px / 40%' : '640px / 50%'}
                  onUpdate:modelValue={(value: string) => update(isDrawer ? { height: value } : { width: value })}
                />
                <span class={hintClass}>{isDrawer ? '抽屉宽度或高度，取决于展开方向' : '支持 px、%、vw 等单位'}</span>
              </label>

              {isDrawer ? (
                <label class={fieldClass}>
                  <span class={labelClass}>展开方向</span>
                  <ElSelect
                    modelValue={current.direction || 'rtl'}
                    onUpdate:modelValue={(value: string) => update({ direction: value })}
                  >
                    <ElOption label="从右侧展开" value="rtl" />
                    <ElOption label="从左侧展开" value="ltr" />
                    <ElOption label="从底部展开" value="btt" />
                    <ElOption label="从顶部展开" value="ttb" />
                  </ElSelect>
                </label>
              ) : null}
            </section>

            <section class={sectionClass}>
              <SectionTitle>关闭行为</SectionTitle>
              <div class="flex flex-col gap-3">
                <label class={switchRowClass}>
                  <span class="flex flex-col gap-0.5">
                    <span>点击遮罩关闭</span>
                    <span class={hintClass}>点击弹框外部的遮罩层时关闭</span>
                  </span>
                  <ElSwitch
                    modelValue={current.config.closeOnClickModal === true}
                    onUpdate:modelValue={(value: string | number | boolean) =>
                      updateConfig({ closeOnClickModal: Boolean(value) })
                    }
                  />
                </label>
                <label class={switchRowClass}>
                  <span class="flex flex-col gap-0.5">
                    <span>按 ESC 关闭</span>
                    <span class={hintClass}>键盘按下 Esc 时关闭</span>
                  </span>
                  <ElSwitch
                    modelValue={current.config.closeOnPressEscape !== false}
                    onUpdate:modelValue={(value: string | number | boolean) =>
                      updateConfig({ closeOnPressEscape: Boolean(value) })
                    }
                  />
                </label>
                <label class={switchRowClass}>
                  <span class="flex flex-col gap-0.5">
                    <span>关闭后销毁内容</span>
                    <span class={hintClass}>下次打开重新挂载，避免残留内部状态</span>
                  </span>
                  <ElSwitch
                    modelValue={current.config.destroyOnClose === true}
                    onUpdate:modelValue={(value: string | number | boolean) =>
                      updateConfig({ destroyOnClose: Boolean(value) })
                    }
                  />
                </label>
                <label class={switchRowClass}>
                  <span class="flex flex-col gap-0.5">
                    <span>显示底部按钮</span>
                    <span class={hintClass}>使用默认的取消/确定按钮</span>
                  </span>
                  <ElSwitch
                    modelValue={current.config.showFooter !== false}
                    onUpdate:modelValue={(value: string | number | boolean) =>
                      updateConfig({ showFooter: Boolean(value) })
                    }
                  />
                </label>
                <label class={switchRowClass}>
                  <span class="flex flex-col gap-0.5">
                    <span>确认后自动关闭</span>
                    <span class={hintClass}>执行「确认事件」后自动关闭；需要失败不关闭时关掉</span>
                  </span>
                  <ElSwitch
                    modelValue={current.config.closeOnConfirm !== false}
                    onUpdate:modelValue={(value: string | number | boolean) =>
                      updateConfig({ closeOnConfirm: Boolean(value) })
                    }
                  />
                </label>
              </div>
            </section>

            <section class={sectionClass}>
              <SectionTitle>事件</SectionTitle>
              <p class={hintClass}>
                打开、关闭、确认、取消事件在「弹框事件」页签配置；可在事件里调用接口、设置变量或刷新主页面。
              </p>
            </section>
          </div>
        </ElScrollbar>
      );
    };
  },
});
