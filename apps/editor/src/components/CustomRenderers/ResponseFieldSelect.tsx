import { computed, defineComponent, type PropType } from 'vue';
import { ElFormItem, ElOption, ElSelect } from 'element-plus';
import { useApiResponseFields } from '@/composables/useApiResponseFields';
import FieldLabel from '@/components/FieldLabel';
import { cn } from '@/utils/cn';

/**
 * 数据 / 字段选择器：候选来自已绑定接口返回；绿 = 正确、黄 = 待补、灰 = 判断不了。
 */
const FormItemStyle = 'pl-4 pr-4 mb-2!';
const StatusStyle = 'mt-1 text-[12px] leading-5';

type StatusTone = 'ok' | 'warn' | 'muted';

const FIELD_LABELS: Record<string, string> = {
  dataField: '数据字段',
  xGroupField: '分组字段',
  xLabelField: '标签字段',
  xField: 'X轴字段',
  yField: 'Y轴字段',
  nameField: '名称字段',
  valueField: '数值字段',
  percentField: '占比字段',
  pointNameField: '点位名称字段',
  pointLngField: '经度字段',
  pointLatField: '纬度字段',
  pointTypeField: '分组字段',
};

const toneClass = (tone: StatusTone): string => {
  if (tone === 'ok') return 'text-success';
  if (tone === 'warn') return 'text-warning';
  return 'text-muted-foreground';
};

export default defineComponent({
  name: 'ResponseFieldSelect',
  props: {
    formData: { type: Object as PropType<any>, required: true },
    /** 要读写的属性名：dataField（顶层数据数组）+ 行级字段（xField / nameField / valueField） */
    field: { type: String, default: 'dataField' },
    /** 字段说明：来自 Schema attrs.help，展示在 label 右侧的提示图标里 */
    help: { type: String, default: '' },
    /** 数据字段期望的形状：array 默认取数据数组；object 取对象本身（如日历的日期→类型映射） */
    expect: { type: String as PropType<'array' | 'object'>, default: 'array' },
  },
  setup(props) {
    const { apiId, payload, payloadObject, dataField, dataRows, rowKeys, candidateKeys, optionKeysOf } =
      useApiResponseFields(props.formData);

    const isDataField = computed(() => props.field === 'dataField');
    const expectObject = computed(() => props.expect === 'object');
    const isAxisField = computed(() => props.field === 'xField' || props.field === 'yField');
    const label = computed(() => FIELD_LABELS[props.field] || props.field);
    const axisName = computed(() => (props.field === 'yField' ? 'Y 轴' : 'X 轴'));
    const currentValue = computed(() => String(props.formData?.[props.field] || '').trim());
    const optionKeys = computed(() => {
      // 对象字段只列「值是对象」的键：对象本身的日期键（2026-12-01 这类）不应出现在下拉里
      if (isDataField.value && expectObject.value && payloadObject.value) {
        const objectKeys = Object.keys(payloadObject.value).filter((key) => {
          const value = payloadObject.value?.[key];
          return !!value && typeof value === 'object' && !Array.isArray(value);
        });
        return optionKeysOf(currentValue.value, objectKeys);
      }
      return optionKeysOf(currentValue.value, isDataField.value ? candidateKeys.value : rowKeys.value);
    });

    const rows = computed<any[]>(() => dataRows.value || []);

    /** 是否配了固定类目轴（留空时实际生效的那个）；条形图的类目轴在 yAxis */
    const hasStaticAxis = computed(() => {
      const axis = props.formData?.[props.field === 'yField' ? 'yAxis' : 'xAxis'];
      if (Array.isArray(axis)) return axis.filter(Boolean).length > 0;
      return Boolean(String(axis || '').trim());
    });

    const status = computed<{ tone: StatusTone; text: string } | null>(() => {
      if (!apiId.value) {
        if (isDataField.value) {
          return { tone: 'muted', text: '未绑定数据源：组件不使用接口返回，此处可留空。' };
        }
        if (isAxisField.value) {
          return { tone: 'muted', text: `未绑定数据源：${axisName.value}使用配置里的固定类目，此处可留空。` };
        }
        return { tone: 'muted', text: `未绑定数据源：${label.value}留空时按行内的同名字段取值。` };
      }
      if (payload.value === undefined || payload.value === null) {
        return { tone: 'muted', text: '接口数据尚未加载，运行页面后这里会列出可选字段。' };
      }

      if (isDataField.value) {
        if (expectObject.value) {
          if (!payloadObject.value) {
            return { tone: 'warn', text: '接口返回不是对象，无法按字段取对象数据。' };
          }
          if (!dataField.value) return { tone: 'ok', text: '接口返回本身就是对象，此处留空即可。' };
          if (!Object.prototype.hasOwnProperty.call(payloadObject.value, dataField.value)) {
            return { tone: 'warn', text: `接口返回里没有「${dataField.value}」，组件取不到数据。` };
          }
          const objectValue = payloadObject.value[dataField.value];
          if (!objectValue || typeof objectValue !== 'object' || Array.isArray(objectValue)) {
            return { tone: 'warn', text: `「${dataField.value}」不是对象，组件取不到数据。` };
          }
          return { tone: 'ok', text: `已按「${dataField.value}」读取对象。` };
        }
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
        if (isAxisField.value) {
          return {
            tone: hasStaticAxis.value ? 'muted' : 'warn',
            text: hasStaticAxis.value
              ? `留空：${axisName.value}使用配置里的固定类目。`
              : `留空：${axisName.value}暂无取值，可在这里选择数据行的字段，或配置固定类目。`,
          };
        }
        return { tone: 'muted', text: `留空：${label.value}按行内的同名字段取值。` };
      }
      if (!rowKeys.value.includes(currentValue.value)) {
        return { tone: 'warn', text: `数据行里没有「${currentValue.value}」，${label.value}会取到空值。` };
      }
      return { tone: 'ok', text: `已按数据行的「${currentValue.value}」取${label.value}。` };
    });

    const placeholder = computed(() => {
      if (isDataField.value) {
        return expectObject.value ? '留空表示接口返回本身就是对象' : '留空表示接口返回本身就是数组';
      }
      if (isAxisField.value) return `留空使用配置里的固定${axisName.value}类目`;
      return '留空按行内同名字段取值';
    });

    return () => (
      <ElFormItem class={FormItemStyle} v-slots={{ label: () => <FieldLabel label={label.value} help={props.help} /> }}>
        <ElSelect
          modelValue={currentValue.value}
          filterable
          allowCreate
          defaultFirstOption
          clearable
          placeholder={placeholder.value}
          onUpdate:modelValue={(value: string) => {
            props.formData[props.field] = value || '';
          }}
        >
          {optionKeys.value.map((key) => (
            <ElOption key={key} label={key} value={key} />
          ))}
        </ElSelect>
        {status.value ? <div class={cn(StatusStyle, toneClass(status.value.tone))}>{status.value.text}</div> : null}
      </ElFormItem>
    );
  },
});
