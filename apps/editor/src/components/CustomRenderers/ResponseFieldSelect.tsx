import { computed, defineComponent, type PropType } from 'vue';
import { ElFormItem, ElOption, ElSelect } from 'element-plus';
import { useApiResponseFields } from '@/composables/useApiResponseFields';
import { cn } from '@/utils/cn';

/**
 * 「数据字段」/「X轴字段」的编辑器：字段名下拉，候选来自当前绑定的接口返回。
 *
 * - 数据字段：接口返回的**顶层**键（承载数据数组），留空表示返回本身即数组；
 * - X轴字段：**数据行**里的键（图表 X 轴取每行的这个字段），留空沿用配置的固定 X 轴。
 *
 * 两者都容易被填错而静默失效（字段不存在 → 表格空、图表 X 轴空），
 * 所以下拉 + 状态行把「为什么取不到数据」直接写在控件里，而不是只给一句说明。
 * 状态行只讲配置结论，不铺开接口返回的数据内容（行数、行字段、取值示例都不展示）。
 * 颜色口径：绿色 = 配置正确、无需处理；黄色 = 需要你补一步；灰色 = 还判断不了（未绑定 / 未加载）。
 */
const FormItemStyle = 'pl-4 pr-4 mb-2!';
const HintStyle = 'mt-1 text-[12px] leading-5 text-muted-foreground';
const StatusStyle = 'mt-1 text-[12px] leading-5';

type StatusTone = 'ok' | 'warn' | 'muted';

const toneClass = (tone: StatusTone): string => {
  if (tone === 'ok') return 'text-success';
  if (tone === 'warn') return 'text-warning';
  return 'text-muted-foreground';
};

export default defineComponent({
  name: 'ResponseFieldSelect',
  props: {
    formData: { type: Object as PropType<any>, required: true },
    /** 要读写的属性名：dataField | xField */
    field: { type: String as PropType<'dataField' | 'xField'>, default: 'dataField' },
  },
  setup(props) {
    const { apiId, payload, payloadObject, dataField, dataRows, rowKeys, candidateKeys, optionKeysOf } =
      useApiResponseFields(props.formData);

    const isAxisField = computed(() => props.field === 'xField');
    const label = computed(() => (isAxisField.value ? 'X轴字段' : '数据字段'));
    const currentValue = computed(() => String(props.formData?.[props.field] || '').trim());
    const optionKeys = computed(() =>
      optionKeysOf(currentValue.value, isAxisField.value ? rowKeys.value : candidateKeys.value),
    );

    const rows = computed<any[]>(() => dataRows.value || []);

    /** 是否配了固定 X 轴（留空时实际生效的那个） */
    const hasStaticAxis = computed(() => {
      const axis = props.formData?.xAxis;
      if (Array.isArray(axis)) return axis.filter(Boolean).length > 0;
      return Boolean(String(axis || '').trim());
    });

    const status = computed<{ tone: StatusTone; text: string } | null>(() => {
      if (!apiId.value) {
        return {
          tone: 'muted',
          text: isAxisField.value
            ? '未绑定数据源：X 轴使用配置里的固定 X 轴，此处可留空。'
            : '未绑定数据源：组件不使用接口返回，此处可留空。',
        };
      }
      if (payload.value === undefined || payload.value === null) {
        return { tone: 'muted', text: '接口数据尚未加载，运行页面后这里会列出可选字段。' };
      }

      if (!isAxisField.value) {
        if (Array.isArray(payload.value)) return { tone: 'ok', text: '接口返回本身就是数组，此处留空即可。' };
        if (!payloadObject.value) return { tone: 'warn', text: '接口返回既不是数组也不是对象，无法按字段取数据。' };
        if (!dataField.value) {
          return { tone: 'warn', text: '接口返回是对象，需要指定承载数据数组的字段，否则组件取不到数据。' };
        }
        if (!Object.prototype.hasOwnProperty.call(payloadObject.value, dataField.value)) {
          return { tone: 'warn', text: `接口返回里没有「${dataField.value}」，组件取不到数据。` };
        }
        if (!Array.isArray(payloadObject.value[dataField.value])) {
          return { tone: 'warn', text: `「${dataField.value}」不是数组，组件取不到数据。` };
        }
        return { tone: 'ok', text: `已按「${dataField.value}」读取数据数组。` };
      }

      if (!dataRows.value) {
        if (payloadObject.value && !dataField.value) {
          return { tone: 'warn', text: '接口返回是对象，请先在「数据字段」里指定承载数据数组的字段。' };
        }
        if (dataField.value) {
          return { tone: 'warn', text: `「${dataField.value}」不是数组，请先在「数据字段」里修正。` };
        }
        return { tone: 'warn', text: '接口返回里没有可用的数据数组。' };
      }
      if (!rows.value.length) {
        return { tone: 'muted', text: '接口有返回但没有数据行，暂无行字段可选。' };
      }
      if (!currentValue.value) {
        return {
          tone: hasStaticAxis.value ? 'muted' : 'warn',
          text: hasStaticAxis.value
            ? '留空：X 轴使用配置里的固定 X 轴。'
            : '留空：X 轴暂无取值，可在这里选择数据行的字段，或配置固定 X 轴。',
        };
      }
      if (!rowKeys.value.includes(currentValue.value)) {
        return { tone: 'warn', text: `数据行里没有「${currentValue.value}」，X 轴会取到空值。` };
      }
      return { tone: 'ok', text: `已按数据行的「${currentValue.value}」取 X 轴。` };
    });

    const hintText = computed(() => {
      if (isAxisField.value) {
        return 'X 轴取数据行里的哪个字段。候选来自接口返回的数据行；留空则沿用「图表数据」里配置的固定 X 轴。';
      }
      return '接口返回中承载数据数组的字段名：表格的行、图表系列的数值与 X 轴都取自这个数组。示例：返回 { "list": [...] } 时选 list。';
    });

    return () => (
      <ElFormItem class={FormItemStyle} label={label.value}>
        <ElSelect
          modelValue={currentValue.value}
          filterable
          allowCreate
          defaultFirstOption
          clearable
          placeholder={isAxisField.value ? '留空使用配置里的固定 X 轴' : '留空表示接口返回本身就是数组'}
          onUpdate:modelValue={(value: string) => {
            props.formData[props.field] = value || '';
          }}
        >
          {optionKeys.value.map((key) => (
            <ElOption key={key} label={key} value={key} />
          ))}
        </ElSelect>
        <div class={HintStyle}>{hintText.value}</div>
        {status.value ? <div class={cn(StatusStyle, toneClass(status.value.tone))}>{status.value.text}</div> : null}
      </ElFormItem>
    );
  },
});
