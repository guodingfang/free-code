import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ElCheckbox, ElCheckboxGroup, ElInput, ElOption, ElSelect } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import type { Item, ItemLayer } from '@/api';
import {
  ITEM_DEFAULT_LAYERS_BY_INTENT,
  ITEM_CODE_OPTIONS,
  ITEM_LAYER_LABEL,
  ITEM_SCENE_OPTIONS,
  ITEM_TEXT_MAX,
  ITEM_TEXT_SINGLE_MAX,
  ITEM_KIND_DESC,
  KIND_INTENT_OPTIONS,
  blankItemForm,
  buildItemPayload,
  itemFormOf,
  itemIntentGroup,
  validateItemForm,
  type ItemFormValue,
} from '../items';
import { metricLabelClass } from '../styles';

const fieldClass = 'flex flex-col gap-1';
const hintClass = 'text-[11px] leading-4 text-foreground-disabled';

/**
 * 下拉项：主标签 + 一句人话解释。
 * EP 的 `.el-select-dropdown__item` 固定 34px 高、行高 34px，两行内容会被压在一起，
 * 必须用 important 覆盖高度与行高，否则文字会重叠。
 */
function renderRichOption(value: string, label: string, desc: string) {
  return (
    <ElOption key={value} value={value} label={label} class="h-auto! py-1.5! leading-tight!">
      <div class="flex flex-col gap-0.5 pr-2">
        <span class="text-[12px] font-medium leading-4 text-foreground-emphasis">{label}</span>
        <span class="text-[11px] leading-4 text-foreground-secondary">{desc}</span>
      </div>
    </ElOption>
  );
}

/**
 * 新增 / 编辑一条自成长项。
 *
 * 手动新增**直接生效**（没有待处理这一步），所以提交按钮旁边的说明必须讲清楚，
 * 否则人会以为还能先存草稿。想先存草稿只有一条路：建完立刻停用。
 */
export default defineComponent({
  name: 'AiQualityItemFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    /** 传 null = 新增 */
    item: { type: Object as PropType<Item | null>, default: null },
    saving: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    const form = ref<ItemFormValue>(blankItemForm());
    const error = ref('');

    const editing = computed(() => props.item != null);
    /** 长度档由正文长度推导（≤200 单句 / >200 整段），只影响上限与默认投递层 */
    const derivedType = computed(() => (form.value.text.trim().length > ITEM_TEXT_SINGLE_MAX ? 'VARIANT' : 'RULE'));
    const intentGroup = computed(() => itemIntentGroup(form.value.kind));

    const reset = () => {
      form.value = props.item ? itemFormOf(props.item) : blankItemForm();
      // 编辑空正文的 pending 项时，正文框聚焦没有意义；报错保持清空
      error.value = '';
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) reset();
      },
    );

    /** 语义切换时把注入层恢复成该语义的默认值；不能靠 watch，否则编辑回填也会被重置 */
    const changeKind = (next: string) => {
      form.value.kind = next;
      form.value.layers = [...ITEM_DEFAULT_LAYERS_BY_INTENT[itemIntentGroup(next)]];
    };

    const submit = () => {
      const message = validateItemForm(form.value);
      error.value = message ?? '';
      if (message) return;
      emit('submit', buildItemPayload(form.value));
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={editing.value ? '编辑自成长项' : '新增自成长项'}
        width="680px"
        autoHeight
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex flex-col gap-3">
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div class={fieldClass}>
                  <span class={metricLabelClass}>这条在说什么</span>
                  <ElSelect
                    modelValue={form.value.kind}
                    onChange={(value: string) => changeKind(value || 'REQUIREMENT')}
                  >
                    {KIND_INTENT_OPTIONS.map((option) =>
                      renderRichOption(option.value, option.label, ITEM_KIND_DESC[option.value] ?? ''),
                    )}
                  </ElSelect>
                  <span class={hintClass}>
                    {intentGroup.value === 'defect'
                      ? '平台缺陷：注入时挂「本平台已知缺陷」段标题 —— 模型会读成「绕开这个坑」。'
                      : '额外要求：注入时挂「额外要求」段标题 —— 模型会读成「这次多做这件事」。'}
                  </span>
                </div>
                <div class={fieldClass}>
                  <span class={metricLabelClass}>标题（可选）</span>
                  <ElInput
                    modelValue={form.value.title}
                    maxlength={80}
                    placeholder="缺省取正文前 40 字"
                    onUpdate:modelValue={(value: string) => (form.value.title = value)}
                  />
                </div>
              </div>

              <div class={fieldClass}>
                <span class={metricLabelClass}>正文</span>
                <ElInput
                  modelValue={form.value.text}
                  type="textarea"
                  rows={4}
                  maxlength={ITEM_TEXT_MAX}
                  showWordLimit
                  placeholder={
                    intentGroup.value === 'defect'
                      ? '- 图表组件必须绑定数据来源\n- 不要写组件契约里没有声明的属性'
                      : '一段整段指令，例如：页面只保留一个图表网格，多个图表用 Tabs 分页承载。'
                  }
                  onUpdate:modelValue={(value: string) => (form.value.text = value)}
                />
                <span class={hintClass}>
                  上限 {ITEM_TEXT_MAX} 字。超过 {ITEM_TEXT_SINGLE_MAX} 字会按「整段」存储（
                  {derivedType.value === 'VARIANT' ? '当前是整段' : '当前是单句'}），但这只影响长度上限，
                  不影响它挂哪个段标题。
                </span>
              </div>

              <div class={fieldClass}>
                <span class={metricLabelClass}>注入层</span>
                <ElCheckboxGroup
                  modelValue={form.value.layers}
                  onChange={(value: string[] | number[]) => (form.value.layers = [...value] as ItemLayer[])}
                >
                  {(['plan', 'act', 'reason'] as ItemLayer[]).map((layer) => (
                    <ElCheckbox key={layer} value={layer}>
                      {ITEM_LAYER_LABEL[layer]}
                    </ElCheckbox>
                  ))}
                </ElCheckboxGroup>
                <span class={hintClass}>
                  plan = 规划，act = 生成 / 修改 / 修复，reason = ReAct 决策（只有 256 token 预算）。layers
                  是唯一真源，不再有「某类型不能进某层」的硬编码。
                </span>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div class={fieldClass}>
                  <span class={metricLabelClass}>适用场景（可选）</span>
                  <ElSelect
                    modelValue={form.value.appliesTo}
                    multiple
                    filterable
                    allowCreate
                    defaultFirstOption
                    placeholder="留空 = 按注入层自动推导"
                    onChange={(value: string[]) => (form.value.appliesTo = [...value])}
                  >
                    {ITEM_SCENE_OPTIONS.map((scene) => renderRichOption(scene.value, scene.label, scene.desc))}
                  </ElSelect>
                  <span class={hintClass}>只在「这条仅适用于某一种生成」时才选；留空由后端按注入层推导。</span>
                </div>
                <div class={fieldClass}>
                  <span class={metricLabelClass}>命中关键词（可选）</span>
                  <ElSelect
                    modelValue={form.value.whenKeywords}
                    multiple
                    filterable
                    allowCreate
                    defaultFirstOption
                    placeholder="非空时必须命中其一才注入"
                    onChange={(value: string[]) => (form.value.whenKeywords = [...value])}
                  />
                </div>
                <div class={fieldClass}>
                  <span class={metricLabelClass}>限定组件（可选）</span>
                  <ElInput
                    modelValue={form.value.component}
                    placeholder="如 ChartPro；页面里没有它就不注入"
                    onUpdate:modelValue={(value: string) => (form.value.component = value)}
                  />
                </div>
                <div class={fieldClass}>
                  <span class={metricLabelClass}>目标错误码（可选）</span>
                  <ElSelect
                    modelValue={form.value.targetCodes}
                    multiple
                    filterable
                    allowCreate
                    defaultFirstOption
                    placeholder="选它想压低的错误码"
                    onChange={(value: string[]) => (form.value.targetCodes = [...value])}
                  >
                    {ITEM_CODE_OPTIONS.map((code) => renderRichOption(code.value, code.label, code.desc))}
                  </ElSelect>
                  <span class={hintClass}>效果回写只统计这些错误码；不选就没法证明它有没有用。</span>
                </div>
              </div>

              <div class={fieldClass}>
                <span class={metricLabelClass}>备注（可选，不注入）</span>
                <ElInput
                  modelValue={form.value.note}
                  placeholder="为什么加这条"
                  onUpdate:modelValue={(value: string) => (form.value.note = value)}
                />
              </div>

              {error.value ? <p class="m-0 text-[11.5px] leading-4 text-danger">{error.value}</p> : null}

              <p class="m-0 text-[11px] leading-4 text-foreground-disabled">
                {editing.value
                  ? '编辑后 version +1。自动项的正文由挖掘器维护 —— 只有人工项与待处理项可以编辑。'
                  : '手动新增会直接生效并开始注入后续生成；没有「待处理」这一步。'}
              </p>
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end gap-2">
              <Button disabled={props.saving} onClick={() => emit('update:modelValue', false)}>
                取消
              </Button>
              <Button type="primary" loading={props.saving} onClick={submit}>
                {editing.value ? '保存修改' : '新增并生效'}
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
