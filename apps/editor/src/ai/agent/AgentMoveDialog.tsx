import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import type { AgentConversation, AgentConversationGroup } from '@free-code/ai/agent';
import { Button, Dialog } from '@free-code/ui';
import { hintClass } from './styles';

const bodyClass = 'flex flex-col gap-2';

/** 移动到分组：分组是平铺列表，用下拉比一堆按钮更省空间 */
export default defineComponent({
  name: 'AgentMoveDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    /** 待移动的会话；为 null 时弹框不渲染内容 */
    conversation: { type: Object as PropType<AgentConversation | null>, default: null },
    groups: { type: Array as PropType<AgentConversationGroup[]>, default: () => [] },
    submitting: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'confirm'],
  setup(props, { emit }) {
    /** 空串代表「移出分组」，提交时转成 null */
    const target = ref('');

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) target.value = props.conversation?.groupId ?? '';
      },
    );

    const groupName = computed(
      () => props.groups.find((group) => group.id === (props.conversation?.groupId ?? ''))?.name || '未分组',
    );

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="移动到分组"
        width="420px"
        autoHeight
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class={bodyClass}>
              <span class="truncate text-[12.5px] text-foreground">
                会话：{props.conversation?.title || '未命名会话'}
              </span>
              <span class={hintClass}>当前：{groupName.value}</span>
              <ElSelect v-model={target.value} style={{ width: '100%' }} placeholder="选择分组">
                <ElOption label="未分组（移出分组）" value="" />
                {props.groups.map((group) => (
                  <ElOption key={group.id} label={group.name} value={group.id} />
                ))}
              </ElSelect>
              {props.groups.length === 0 ? (
                <span class={hintClass}>还没有分组。先在左栏「新建分组」，再回来移动。</span>
              ) : null}
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end gap-2">
              <Button disabled={props.submitting} onClick={() => emit('update:modelValue', false)}>
                取消
              </Button>
              <Button type="primary" loading={props.submitting} onClick={() => emit('confirm', target.value || null)}>
                确定
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
