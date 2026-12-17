import { computed, defineAsyncComponent, defineComponent, ref, watch, type PropType } from 'vue';
import { ElFormItem } from 'element-plus';
import FieldLabel from '@/components/FieldLabel';
import { cn } from '@/utils/cn';

const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

const FormItemStyle = 'pl-4 pr-4 mb-2!';
const statusClass = 'mt-1 text-[11px] leading-4';

/** 数组 / 对象的规模提示；解析失败时返回空串（错误由校验分支单独提示） */
function describeJson(text: string): string {
  if (!text.trim()) return '';
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return `共 ${parsed.length} 项`;
    if (parsed && typeof parsed === 'object') return `共 ${Object.keys(parsed).length} 个字段`;
    return '';
  } catch {
    return '';
  }
}

/**
 * JSON 字段的代码编辑器：用 monaco 显示与编辑，格式错误时保留上次有效值、只提示不落库，
 * 避免把写坏的 JSON 直接写进页面数据让运行时解析回落。
 */
export default defineComponent({
  name: 'JsonCodeField',
  props: {
    formData: { type: Object as PropType<any>, required: true },
    field: { type: String, required: true },
    label: { type: String, default: '' },
    help: { type: String, default: '' },
    height: { type: String, default: '180px' },
  },
  setup(props) {
    const saved = computed(() => String(props.formData?.[props.field] ?? ''));
    const draft = ref(saved.value);
    const error = ref('');
    const summary = ref(describeJson(saved.value));

    // 切换组件时整个 props 对象换掉，之前的草稿与错误提示不能留到下一个组件
    watch(
      () => props.formData,
      () => {
        draft.value = saved.value;
        error.value = '';
        summary.value = describeJson(saved.value);
      },
      { immediate: true },
    );

    // 外部改写（撤销、AI 应用）同步回编辑器；值相同就不动，避免光标被拉回开头
    watch(saved, (value) => {
      if (value === draft.value) return;
      draft.value = value;
      error.value = '';
      summary.value = describeJson(value);
    });

    const onChange = (value: string) => {
      draft.value = value ?? '';
      const text = draft.value.trim();
      if (!text) {
        error.value = '';
        summary.value = '';
        props.formData[props.field] = '';
        return;
      }
      try {
        JSON.parse(text);
      } catch (parseError) {
        error.value = `JSON 格式错误：${parseError instanceof Error ? parseError.message : String(parseError)}`;
        return;
      }
      error.value = '';
      summary.value = describeJson(text);
      props.formData[props.field] = text;
    };

    return () => (
      <ElFormItem class={FormItemStyle} v-slots={{ label: () => <FieldLabel label={props.label} help={props.help} /> }}>
        <div class="w-full min-w-0">
          <CodeEditor language="json" height={props.height} modelValue={draft.value} onUpdate:modelValue={onChange} />
          {error.value ? (
            <div class={cn(statusClass, 'text-danger')}>{error.value}</div>
          ) : summary.value ? (
            <div class={cn(statusClass, 'text-muted-foreground')}>{summary.value}</div>
          ) : null}
        </div>
      </ElFormItem>
    );
  },
});
