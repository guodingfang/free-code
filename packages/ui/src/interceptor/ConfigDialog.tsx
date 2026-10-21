import { defineComponent, ref, watch, type PropType } from 'vue';
import { ElButton } from 'element-plus';
import { css } from '@emotion/css';
import type { RequestInterceptors } from '@free-code/types';
import { Dialog } from '../Dialog';
import InterceptorRuleList from './RuleList';
import type { ContextCandidate } from './contextCandidates';

const footerHintCss = css({
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
  lineHeight: 1.6,
  minWidth: 0,
});
const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '16px',
});
const footerActionsCss = css({ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 });

/**
 * InterceptorConfigDialog —— 某「一层」请求拦截器编辑弹窗（模块 / 页面 / 接口 共用）。
 *
 * 弹窗只负责「草稿 + 确定/取消」边界：规则列表由 InterceptorRuleList 渲染并即时序列化为
 * `draft`，取消直接丢弃；「确定」把 draft emit 给宿主。规则本身的增删改由列表内嵌的
 * RuleFormDialog 完成。
 */
export default defineComponent({
  name: 'InterceptorConfigDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    value: { type: Object as PropType<RequestInterceptors | null>, default: null },
    only: { type: String as PropType<'before' | 'after' | 'all'>, default: 'all' },
    readonly: { type: Boolean, default: false },
    title: { type: String, default: '拦截器配置' },
    /** 页面级表达式候选（vars / apis），透传给规则表单的「插入变量」面板 */
    contextCandidates: { type: Array as PropType<ContextCandidate[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'save'],
  setup(props, { emit }) {
    /** 本地草稿：打开时从入参深拷贝，列表内改动即时写回；取消即整体丢弃 */
    const draft = ref<RequestInterceptors | null>(null);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        draft.value = props.value ? (JSON.parse(JSON.stringify(props.value)) as RequestInterceptors) : null;
      },
      { immediate: true },
    );

    const close = () => emit('update:modelValue', false);
    const save = () => {
      emit('save', draft.value);
      close();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={props.title}
        width="720px"
        appendToBody
        autoHeight
        contentHeight="64vh"
        onUpdate:modelValue={(visible: boolean) => emit('update:modelValue', visible)}
      >
        {{
          default: () => (
            <InterceptorRuleList
              modelValue={draft.value}
              only={props.only}
              readonly={props.readonly}
              contextCandidates={props.contextCandidates}
              onUpdate:modelValue={(value: RequestInterceptors | null) => (draft.value = value)}
            />
          ),
          footer: () => (
            <div class={footerClass}>
              <div class={footerHintCss}>
                值的「表达式」类型与「生效条件」支持 <code>{'{{ }}'}</code> 安全表达式（ctx：apis / vars / env /
                sessionStorage / localStorage；后置另含 data / raw；计算列行内含 row / index）。
              </div>
              <div class={footerActionsCss}>
                <ElButton onClick={close}>{props.readonly ? '关闭' : '取消'}</ElButton>
                {props.readonly ? null : (
                  <ElButton type="primary" onClick={save}>
                    确定
                  </ElButton>
                )}
              </div>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
