import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElMessage } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { Button } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
import { useEditorStore, usePageStore } from '@free-code/store';
import type { ApiDefinition, PageVariable } from '@free-code/types';
import type { AiStreamDone } from '@free-code/ai/stream';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { buildActionContext, formatActionPreview, parseActionDraft } from '@free-code/ai/drafts';
import type { ActionDraft } from '@free-code/ai/drafts';
import { ACTION_SCENE } from '@free-code/ai/scenes';
import { JsonPanel } from '../../common';
import type { EventConfigApi } from '../composables/useEventConfig';
import { card, cardTitle, emptyHint, emptyState, emptyTitle, label, opRow, spacer, titleRow } from '../styles';
import ActionRow from './ActionRow';

/** 单个事件的卡片：动作行（可拖拽 / 多选）、添加入口与结构预览 */
export default defineComponent({
  name: 'EventConfigCard',
  props: {
    api: { type: Object as PropType<EventConfigApi>, required: true },
    event: { type: Object as PropType<{ value: string; name: string }>, required: true },
  },
  setup(props) {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    // 发送时的接口 / 变量快照：解析时按同一份数据校验模型输出
    let sentApis: Record<string, ApiDefinition> = {};
    let sentVariables: PageVariable[] = [];

    const buildContext = () => {
      const element = props.api.selected.value;
      sentApis = pageStore.apis || {};
      sentVariables = pageStore.variables || [];
      return buildActionContext({
        element: element ? { id: element.id, type: element.type, name: element.name } : null,
        event: { eventName: props.event.value, label: props.event.name },
        currentActions: props.api.findBinding(props.event.value)?.actions || [],
        apis: sentApis,
        variables: sentVariables,
      });
    };

    const parse = (done: AiStreamDone) => parseActionDraft(done, sentApis, sentVariables);

    const applyDraft = (value: unknown) => {
      const draft = value as ActionDraft;
      const elementId = props.api.selected.value?.id;
      if (!elementId || !draft?.items?.length) {
        ElMessage.info('没有可应用的动作');
        return;
      }
      const applied = editorStore.applyElementEventActions({
        elementId,
        eventName: props.event.value,
        nickName: props.event.name,
        actions: draft.items.map((item) => item.action),
      });
      if (applied) ElMessage.success(`已应用 ${draft.items.length} 个动作`);
      else ElMessage.warning('没有可应用的动作');
    };

    return () => {
      const api = props.api;
      const event = props.event;
      const actions = api.findBinding(event.value)?.actions || [];
      const inMulti = api.inMulti(event.value);
      const count = api.selectedCount(event.value);
      const all = api.isAllChecked(event.value, actions);
      return (
        <div class={card}>
          <div class={titleRow}>
            <div class={cardTitle}>{event.name}</div>
            <div class={spacer} />
            {inMulti ? (
              <ElCheckbox
                modelValue={all}
                indeterminate={count > 0 && !all}
                onUpdate:modelValue={(value: CheckboxValueType) => api.toggleAll(event.value, actions, value === true)}
              >
                全选
              </ElCheckbox>
            ) : (
              <>
                <Button
                  size="small"
                  text
                  type="primary"
                  title="AI 生成动作"
                  onClick={(event: MouseEvent) => {
                    aiAnchor.value = event.currentTarget as HTMLElement;
                    aiVisible.value = true;
                  }}
                >
                  <RenderIcon icon="lucide:sparkles" size={13} />
                </Button>
                {actions.length ? (
                  <Button size="small" text type="primary" onClick={() => api.toggleMulti(event.value)}>
                    多选
                  </Button>
                ) : null}
              </>
            )}
          </div>

          {actions.length === 0 ? (
            <div class={emptyState}>
              <RenderIcon icon="lucide:zap" size={18} class="text-foreground-disabled" />
              <div class={emptyTitle}>还没有添加动作</div>
              <div class={emptyHint}>点击下方「添加动作」或用右上角 AI 生成</div>
            </div>
          ) : null}
          {actions.map((action: any, index: number) => (
            <ActionRow key={index} api={api} event={event} action={action} index={index} inMulti={inMulti} />
          ))}

          {inMulti ? (
            <div class={opRow}>
              <span class={label}>已选 {count}</span>
              <div class={spacer} />
              <Button size="small" type="danger" disabled={count === 0} onClick={() => api.removeSelected(event)}>
                删除选中
              </Button>
              <Button size="small" onClick={() => api.cancelMulti(event.value)}>
                取消
              </Button>
            </div>
          ) : (
            <div class="flex items-center gap-2">
              <Button onClick={() => api.addAction(event)}>添加动作</Button>
              {actions.length > 0 && (
                <Button type="primary" plain onClick={() => api.openFlowEditor(event)}>
                  <RenderIcon icon="lucide:workflow" size={13} />
                  可视化
                </Button>
              )}
            </div>
          )}

          {actions.length ? (
            <JsonPanel title="结构" meta={`${actions.length} 个动作`} value={api.findBinding(event.value)} />
          ) : null}

          <AiInlineAssistant
            modelValue={aiVisible.value}
            onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
            anchor={aiAnchor.value}
            title={`AI 生成动作 · ${event.name}`}
            description="描述触发后要发生的事，AI 会按页面现有的接口与变量生成有序动作链。应用后会替换该事件已有的动作。"
            applyLabel="应用动作"
            sceneRule={ACTION_SCENE}
            buildContext={buildContext}
            parse={parse}
            formatPreview={formatActionPreview}
            examples={['重置查询条件后重新加载列表', '保存成功后提示并刷新列表']}
            promptPlaceholder="描述该事件触发后的行为，如「点击查询按钮，带上表单条件请求设备列表，成功后提示查询完成」"
            onApply={applyDraft}
          />
        </div>
      );
    };
  },
});
