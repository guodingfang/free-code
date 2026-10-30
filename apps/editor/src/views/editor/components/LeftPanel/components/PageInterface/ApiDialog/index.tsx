import { defineComponent, type PropType } from 'vue';
import { ElScrollbar } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import type { ApiDefinition } from '@free-code/types';
import { useApiDialog } from './composables/useApiDialog';
import NavList from './components/NavList';
import DialogFooter from './components/DialogFooter';
import BasicPanel from './components/panels/BasicPanel';
import RequestPanel from './components/panels/RequestPanel';
import MockPanel from './components/panels/MockPanel';
import ResponsePanel from './components/panels/ResponsePanel';
import InterceptorPanel from './components/panels/InterceptorPanel';
import ContractPanel from './components/panels/ContractPanel';
import ContentPanel from './components/panels/ContentPanel';
import {
  layoutClass,
  panelBodyClass,
  panelClass,
  panelDescClass,
  panelExtraClass,
  panelHeadClass,
  panelScrollClass,
  panelTitleClass,
  readonlyBadgeClass,
} from './styles';

/**
 * 数据源新增/编辑弹框。
 * - modelValue 控制显隐；data 为 null 时是「新增」，否则是「编辑」
 * - sourceType='api' 时：左侧分区导航（基础信息 / 入参 / Mock 数据 / 出参 / 拦截器 / VO·DTO 契约），
 *   右侧展示当前分区；各段为独立 FormList，保存时按序聚合校验、失败自动切到对应分区；
 *   其余类型为「基础信息 / 数据内容」两个分区
 * - 契约仅随接口源保存；reference（只读）时契约区展示「来自模块 · 只读」
 */
export default defineComponent({
  name: 'ApiDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<ApiDefinition | null>, default: null },
    readonly: { type: Boolean, default: false },
    /** readonly 时仍放开契约 Tab 编辑（reference 模块接口：wire 字段跟随模块只读，VO/DTO 契约按页面维护） */
    editableContract: { type: Boolean, default: false },
    /** 打开时默认激活的 Tab：request / mock / response / interceptor / contract */
    initialTab: { type: String, default: 'request' },
    /** AI 草稿：data 为 null（新增）时预填表单 */
    draft: { type: Object as PropType<ApiDefinition | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const api = useApiDialog(props, emit);

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={api.title.value}
        width="820px"
        contentPadding="4px 10px 8px 0"
        // 固定弹窗高度：正文拿到确定高度后，左导航 / 右侧面板才能各自独立滚动
        //（不套 Dialog 自带的外层滚动区，避免整张卡片跟着滚，左导航被带着走）
        scrollable={false}
        style={{ height: 'calc(85dvh - 50px)' }}
        align-center
        v-slots={{
          footer: () => (
            <DialogFooter
              id={api.form.id}
              hint={
                api.isReference.value
                  ? '引用模块数据源，wire 字段随模块只读'
                  : api.isEdit.value
                    ? '编辑已有数据源'
                    : '新增数据源，保存后可在画布中引用'
              }
              viewOnly={api.viewOnly.value}
              onClose={api.handleClose}
              onSave={api.handleSave}
            />
          ),
        }}
      >
        <div class={layoutClass}>
          <NavList sections={api.sections.value} activeTab={api.activeTab.value} onSelect={api.setActiveTab} />

          <div class={panelClass}>
            <div class={panelHeadClass}>
              <div style={{ minWidth: 0 }}>
                <div class={panelTitleClass}>{api.activeSection.value.label}</div>
                <div class={panelDescClass}>{api.activeSection.value.description}</div>
              </div>
              {api.activeTab.value === 'basic' && api.isReference.value ? (
                <div class={panelExtraClass}>
                  <span class={readonlyBadgeClass}>模块引用</span>
                </div>
              ) : null}
              {api.activeTab.value === 'contract' ? (
                <div class={panelExtraClass}>
                  {api.contractReadonly.value ? (
                    <span class={readonlyBadgeClass}>来自模块 · 只读</span>
                  ) : (
                    <>
                      <Button size="small" onClick={api.inferSample}>
                        从样例推断
                      </Button>
                      <Button size="small" onClick={api.inferConsumed}>
                        从组件消费反推
                      </Button>
                      <Button
                        size="small"
                        text
                        type="danger"
                        onClick={api.clearContract}
                        disabled={!api.contractDraft.value}
                      >
                        清空
                      </Button>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            <ElScrollbar ref={api.panelScrollRef} class={panelScrollClass}>
              <div class={panelBodyClass}>
                {/* 基础信息始终挂载：公共字段的校验 ref 不能因切分区而丢失 */}
                <BasicPanel api={api} />
                {api.form.sourceType === 'api' ? (
                  <>
                    <RequestPanel api={api} />
                    <MockPanel api={api} />
                    <ResponsePanel api={api} />
                    <InterceptorPanel api={api} />
                    <ContractPanel api={api} />
                  </>
                ) : (
                  <ContentPanel api={api} />
                )}
              </div>
            </ElScrollbar>
          </div>
        </div>
      </Dialog>
    );
  },
});
