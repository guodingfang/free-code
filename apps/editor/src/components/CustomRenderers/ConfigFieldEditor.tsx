import { computed, defineComponent, type PropType } from 'vue';
import { ElFormItem, ElOption, ElSelect, ElTag } from 'element-plus';
import { isPlainObject } from '@free-code/contract';
import { useApiResponseFields } from '@/composables/useApiResponseFields';
import { cn } from '@/utils/cn';

/**
 * 「配置字段」的编辑器。
 *
 * 运行时语义（TablePro / ChartPro 一致）：接口返回对象里的某个字段承载「数据项显隐」，
 * 形如 `{ "字段名": { "visible": false } }` —— 键是列的 field / 系列的 field，值为 false 即隐藏。
 * 纯文本输入看不出：字段名填错会静默不生效、键该写什么、当前接口到底返回了什么。
 *
 * 所以这里做成「下拉选字段 + 接口返回只读预览」：
 * 1. 候选字段来自已绑定接口的返回（运行时数据 → mockData → 契约出参兜底），也可手填；
 * 2. 预览按当前组件的列 / 系列逐个标出 隐藏 / 显示 / 默认显示，接口多出来的键标「未匹配」；
 * 3. 状态行说明为什么不生效（未绑定 / 未加载 / 字段不存在 / 值不是对象）。
 *
 * 预览只读：这份配置由接口返回提供，编辑器不改写它。
 */
const FormItemStyle = 'pl-4 pr-4 mb-2!';
const HintStyle = 'mt-1 text-[12px] leading-5 text-muted-foreground';
const CardStyle = 'mt-2 w-full rounded-md border border-border-light p-2';
const RowStyle = 'flex items-start justify-between gap-2 py-1';

type Target = 'table' | 'chart';
type RowState = 'hidden' | 'shown' | 'default';
type StatusTone = 'ok' | 'warn' | 'muted';

interface EditorItem {
  /** 列的 field / 系列的 field；为空表示该列 / 系列不参与控制（如序号列、未配 field 的系列） */
  key: string;
  label: string;
  note: string;
}

interface PreviewRow extends EditorItem {
  state: RowState;
  /** 接口返回里有这个键，但当前组件没有对应列 / 系列 */
  unmatched: boolean;
}

const tagOfState = (state: RowState): { type: 'danger' | 'success' | 'info'; text: string } => {
  if (state === 'hidden') return { type: 'danger', text: '隐藏' };
  if (state === 'shown') return { type: 'success', text: '显示' };
  return { type: 'info', text: '默认显示' };
};

const toneClass = (tone: StatusTone): string => {
  if (tone === 'warn') return 'text-warning';
  if (tone === 'ok') return 'text-success';
  return 'text-muted-foreground';
};

export default defineComponent({
  name: 'ConfigFieldEditor',
  props: {
    formData: { type: Object as PropType<any>, required: true },
    target: { type: String as PropType<Target>, default: 'table' },
  },
  setup(props) {
    const { apiId, payload, payloadObject, optionKeysOf } = useApiResponseFields();

    const isTable = computed(() => props.target !== 'chart');
    const currentField = computed(() => String(props.formData?.configField || '').trim());
    const optionKeys = computed(() => optionKeysOf(currentField.value));

    const fieldPresent = computed(
      () =>
        Boolean(currentField.value) &&
        Boolean(payloadObject.value) &&
        Object.prototype.hasOwnProperty.call(payloadObject.value, currentField.value),
    );
    const configMap = computed<Record<string, unknown> | undefined>(() => {
      if (!fieldPresent.value || !payloadObject.value) return undefined;
      const value = payloadObject.value[currentField.value];
      return isPlainObject(value) ? (value as Record<string, unknown>) : undefined;
    });
    const fieldValueNotObject = computed(() => fieldPresent.value && !configMap.value);

    const configuredItems = computed<EditorItem[]>(() => {
      if (isTable.value) {
        const columns = Array.isArray(props.formData?.columns) ? props.formData.columns : [];
        return columns.filter(Boolean).map((column: any, index: number) => ({
          key: String(column.field || ''),
          label: String(column.title || column.field || `第 ${index + 1} 列`),
          note: column.visible === false ? '组件里已隐藏' : '',
        }));
      }
      const grids = Array.isArray(props.formData?.grids) ? props.formData.grids : [];
      const items: EditorItem[] = [];
      grids.forEach((grid: any, gridIndex: number) => {
        const series = Array.isArray(grid?.series) ? grid.series : [];
        series.forEach((entry: any, seriesIndex: number) => {
          items.push({
            key: String(entry?.field || ''),
            label: String(entry?.name || entry?.field || `第 ${seriesIndex + 1} 个系列`),
            note: String(grid?.title || `图表 ${gridIndex + 1}`),
          });
        });
      });
      return items;
    });

    /** 不参与控制的项（序号列 / 未配数据字段的系列） */
    const uncontrolledItems = computed(() => configuredItems.value.filter((item) => !item.key));

    const previewRows = computed<PreviewRow[]>(() => {
      const config = configMap.value || {};
      const rows = new Map<string, PreviewRow>();
      configuredItems.value.forEach((item) => {
        if (!item.key || rows.has(item.key)) return;
        const entry = config[item.key] as { visible?: boolean } | undefined;
        rows.set(item.key, {
          ...item,
          state: !entry ? 'default' : entry.visible === false ? 'hidden' : 'shown',
          unmatched: false,
        });
      });
      Object.keys(config).forEach((key) => {
        if (rows.has(key)) return;
        const entry = config[key] as { visible?: boolean } | undefined;
        rows.set(key, {
          key,
          label: key,
          note: '当前组件没有这个字段',
          state: entry?.visible === false ? 'hidden' : 'shown',
          unmatched: true,
        });
      });
      return Array.from(rows.values());
    });

    const status = computed<{ tone: StatusTone; text: string } | null>(() => {
      if (!currentField.value) return null;
      if (!apiId.value) {
        return {
          tone: 'muted',
          text: isTable.value
            ? '当前组件未绑定接口，无法预览；配置需要由数据源返回的同名对象提供。'
            : '未绑定接口：图表的配置字段只在绑定数据源后生效。',
        };
      }
      if (payload.value === undefined || payload.value === null) {
        return { tone: 'muted', text: '接口数据尚未加载，运行页面后这里会显示接口返回的配置。' };
      }
      if (!payloadObject.value) {
        return { tone: 'warn', text: '接口返回不是对象，无法按字段名读取配置。' };
      }
      if (!fieldPresent.value) {
        return { tone: 'warn', text: `接口返回里没有「${currentField.value}」，配置不会生效。` };
      }
      if (fieldValueNotObject.value) {
        return {
          tone: 'warn',
          text: `「${currentField.value}」的值不是对象，需形如 { "字段名": { "visible": false } }。`,
        };
      }
      return { tone: 'ok', text: `已读取接口返回的「${currentField.value}」。` };
    });

    const hintText = computed(() => {
      const keyName = isTable.value ? '列的「字段名」' : '系列的「数据字段」';
      return (
        '接口返回中承载「数据项显隐」的字段名。它的值是对象，键取' +
        keyName +
        '：{ "字段名": { "visible": false } } 表示隐藏，未出现的保持显示。留空不启用。'
      );
    });

    const uncontrolledText = computed(() => {
      if (!uncontrolledItems.value.length) return '';
      const itemName = isTable.value ? '列' : '系列';
      const keyName = isTable.value ? '字段名' : '数据字段';
      const names = uncontrolledItems.value.map((item) => item.label).join('、');
      return `未配${keyName}的${itemName}不受该配置控制：${names}`;
    });

    return () => (
      <ElFormItem class={FormItemStyle} label="配置字段">
        <ElSelect
          modelValue={currentField.value}
          filterable
          allowCreate
          defaultFirstOption
          clearable
          placeholder="选择接口返回里承载显隐配置的字段"
          onUpdate:modelValue={(value: string) => {
            props.formData.configField = value || '';
          }}
        >
          {optionKeys.value.map((key) => (
            <ElOption key={key} label={key} value={key} />
          ))}
        </ElSelect>
        <div class={HintStyle}>{hintText.value}</div>
        {status.value ? (
          <div class={cn('mt-1 text-[12px] leading-5', toneClass(status.value.tone))}>{status.value.text}</div>
        ) : null}

        {configMap.value ? (
          <div class={CardStyle}>
            <div class="flex items-center justify-between">
              <span class="text-[12px] font-medium text-foreground-emphasis">接口返回预览</span>
              <ElTag size="small" type="success" effect="plain">
                只读
              </ElTag>
            </div>
            <div class="mt-1">
              {previewRows.value.map((row) => {
                const tag = tagOfState(row.state);
                return (
                  <div class={RowStyle} key={row.key}>
                    <div class="min-w-0">
                      <div class="truncate text-[12px]">{row.label}</div>
                      <div class="truncate text-[11px] text-muted-foreground">
                        {row.key}
                        {row.note ? ` · ${row.note}` : ''}
                      </div>
                    </div>
                    {row.unmatched ? (
                      <ElTag size="small" type="warning">
                        未匹配
                      </ElTag>
                    ) : (
                      <ElTag size="small" type={tag.type}>
                        {tag.text}
                      </ElTag>
                    )}
                  </div>
                );
              })}
            </div>
            {uncontrolledText.value ? (
              <div class="mt-1 text-[11px] leading-4 text-muted-foreground">{uncontrolledText.value}</div>
            ) : null}
          </div>
        ) : null}
      </ElFormItem>
    );
  },
});
