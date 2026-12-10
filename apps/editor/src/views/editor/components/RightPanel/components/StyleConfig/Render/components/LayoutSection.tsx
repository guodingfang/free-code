import { defineComponent } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElInputNumber, ElSelect } from 'element-plus';
import { InputUnit } from '@free-code/ui/Form';
import { Field } from '../../../common';
import CollapsibleSection from '../../../common/CollapsibleSection';
import { rowClass } from '../../../common/panelUi';
import BoxContainerInput from '../../BoxContainerInput';
import DisplayInput from '../../DisplayInput';
import { OVERFLOW_OPTIONS, POSITION_OPTIONS } from '../../constants';

/** 四个方位偏移：设了定位才有意义；旧数据里可能只有偏移没有定位，按「任一有值」也展示 */
const OFFSET_KEYS = ['top', 'right', 'bottom', 'left'] as const;

/**
 * 偏移行与 Field 的 `w-16` 对齐；不要 2×2，InputUnit 单位段会挤掉输入区。
 */
const offsetRowClass = 'grid grid-cols-[64px_1fr] items-center gap-x-2';

const offsetLabelClass = 'text-[12px] leading-4 text-foreground-secondary';

/** z-index 可能来自旧数据（字符串），统一收敛成数字给 ElInputNumber；空值 = auto */
const readZIndex = (value: CSSProperties['zIndex']): number | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/** 布局分区：显示方式、宽高、内外边距、定位与溢出、位置偏移与层级 */
export default defineComponent({
  name: 'StyleLayoutSection',
  props: {
    formData: { type: Object as PropType<CSSProperties>, default: () => ({}) },
  },
  setup(props) {
    return () => {
      const formData = props.formData;
      const position = (formData['position'] as string) || 'static';
      const positioned = position !== 'static';
      const hasOffset = OFFSET_KEYS.some((key) => {
        const value = formData[key];
        return value !== undefined && value !== null && value !== '';
      });

      return (
        <CollapsibleSection title="布局" ownerKey="style">
          <DisplayInput formData={formData} />
          <div class={rowClass}>
            <Field label="宽度" inline>
              <InputUnit v-model={formData['width']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="高度" inline>
              <InputUnit v-model={formData['height']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="外边距" inline>
              <BoxContainerInput v-model={formData['margin']} type="margin" />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="内边距" inline>
              <BoxContainerInput v-model={formData['padding']} type="padding" />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="定位" inline hint={positioned ? '' : '选相对 / 绝对 / 固定 / 粘性后可填位置偏移'}>
              <ElSelect
                modelValue={position}
                onUpdate:modelValue={(value: any) => (formData['position'] = value)}
                options={POSITION_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="溢出" inline>
              <ElSelect
                modelValue={(formData['overflow'] as string) || 'visible'}
                onUpdate:modelValue={(value: any) => (formData['overflow'] = value)}
                options={OVERFLOW_OPTIONS}
              />
            </Field>
          </div>
          {positioned || hasOffset ? (
            <div class={rowClass}>
              <Field label="位置偏移" note="留空 = auto">
                <div class="flex flex-col gap-1.5">
                  <div class={offsetRowClass} title="top">
                    <span class={offsetLabelClass}>上</span>
                    <InputUnit v-model={formData['top']} />
                  </div>
                  <div class={offsetRowClass} title="right">
                    <span class={offsetLabelClass}>右</span>
                    <InputUnit v-model={formData['right']} />
                  </div>
                  <div class={offsetRowClass} title="bottom">
                    <span class={offsetLabelClass}>下</span>
                    <InputUnit v-model={formData['bottom']} />
                  </div>
                  <div class={offsetRowClass} title="left">
                    <span class={offsetLabelClass}>左</span>
                    <InputUnit v-model={formData['left']} />
                  </div>
                </div>
              </Field>
            </div>
          ) : null}
          <div class={rowClass}>
            <Field
              label="层级"
              inline
              note="z-index，留空 = auto"
              hint={positioned ? '' : '未定位的元素只有作为弹性 / 网格子项时层级才生效'}
            >
              <ElInputNumber
                modelValue={readZIndex(formData['zIndex'])}
                step={1}
                placeholder="auto"
                controlsPosition="right"
                style={{ width: '100%' }}
                onUpdate:modelValue={(value: number | null | undefined) => {
                  // 清空要真的把键删掉：留 undefined 会让 style 对象里多一个空属性
                  if (value === null || value === undefined) delete formData['zIndex'];
                  else formData['zIndex'] = value;
                }}
              />
            </Field>
          </div>
        </CollapsibleSection>
      );
    };
  },
});
