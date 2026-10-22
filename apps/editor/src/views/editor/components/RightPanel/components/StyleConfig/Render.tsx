import { ElInput, ElInputNumber, ElSelect } from 'element-plus';
import { Code2, ChevronDown } from '@free-code/icons';
import { Title, Field } from '../common';
import { rowClass, pairClass, hintClass, cardClass } from '../common/panelUi';
import { InputUnit } from '@free-code/ui/Form';
import { computed, defineAsyncComponent, defineComponent, ref, watch, CSSProperties, PropType } from 'vue';
import { getTokenOptions } from '@free-code/ui';
import { cn } from '@/utils/cn';
import BoxContainerInput from './BoxContainerInput';
import DisplayInput from './DisplayInput';
import { POSITION_OPTIONS, OVERFLOW_OPTIONS, BORDER_STYLE_OPTIONS, TEXT_ALIGN_OPTIONS } from './constants';
import ThemeColorInput from './ThemeColorInput';

const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

/** 颜色类 Token 选项（排除效果分组：效果 token 只在效果面板消费） */
const COLOR_TOKEN_OPTIONS = [
  ...getTokenOptions({ types: ['color'], excludeGroups: ['effect'] }).map((option) => ({
    label: option.label,
    value: option.value,
  })),
  { label: '自定义颜色', value: '__custom__' },
];

/** 字重 Token 选项 */
const FONT_WEIGHT_OPTIONS = getTokenOptions({ types: ['select'], excludeGroups: ['effect', 'motion'] }).map(
  (option) => ({ label: option.label, value: option.value }),
);

const cssToggleClass =
  'flex items-center justify-between gap-2 w-full h-9 px-2.5 border-0 bg-background-subtle font-[inherit] text-[12px] font-semibold text-foreground cursor-pointer transition-colors duration-150 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--border-color-focus)]';

/** 判断作用域 CSS 是否已有实际声明（模板里只有空规则 -> 未修改） */
const hasDeclarations = (css: string): boolean => /\{[^}]*\S[^}]*\}/.test(css.replace(/\/\*[\s\S]*?\*\//g, ''));

/**
 * 样式面板主体。
 *
 * 必须用 defineComponent 拿组件实例：`cssOpen` 是渲染期交互状态，
 * 若沿用普通函数组件，每次重渲染都会重新 `ref(false)`，点击后立刻被重置回收起。
 */
export default defineComponent({
  name: 'StyleRender',
  props: {
    scopeCss: { type: String, default: '' },
    formData: { type: Object as PropType<CSSProperties>, default: () => ({}) },
    onUpdateScopeCss: {
      type: Function as PropType<(value: string) => void>,
      required: true,
    },
  },
  setup(props) {
    // 自定义 CSS 是低频操作：默认收起，避免 200px 编辑器把布局/外观挤到需要滚动才能看到；
    // 但选中一个已经写过作用域样式的组件时自动展开，否则用户会以为 CSS 丢了。
    const cssOpen = ref(hasDeclarations(props.scopeCss));
    const cssEdited = computed(() => hasDeclarations(props.scopeCss));

    watch(
      () => props.scopeCss,
      (value) => {
        if (hasDeclarations(value)) cssOpen.value = true;
      },
    );

    return () => {
      const { scopeCss, onUpdateScopeCss, formData } = props;

      return (
        <div class="flex flex-col pb-4">
          <Title label="布局" />
          <DisplayInput formData={formData} />
          <div class={rowClass}>
            <Field label="宽度">
              <InputUnit v-model={formData['width']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="高度">
              <InputUnit v-model={formData['height']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="外边距">
              <BoxContainerInput v-model={formData['margin']} type="margin" />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="内边距">
              <BoxContainerInput v-model={formData['padding']} type="padding" />
            </Field>
          </div>
          <div class={pairClass}>
            <Field label="定位">
              <ElSelect
                modelValue={(formData['position'] as string) || 'static'}
                onUpdate:modelValue={(value: any) => (formData['position'] = value)}
                options={POSITION_OPTIONS}
              />
            </Field>
            <Field label="溢出">
              <ElSelect
                modelValue={(formData['overflow'] as string) || 'visible'}
                onUpdate:modelValue={(value: any) => (formData['overflow'] = value)}
                options={OVERFLOW_OPTIONS}
              />
            </Field>
          </div>

          <Title label="外观" />
          <div class={rowClass}>
            <Field label="背景色">
              <ThemeColorInput
                modelValue={(formData['backgroundColor'] as string) || ''}
                onUpdateModelValue={(value: string) => (formData['backgroundColor'] = value)}
                options={COLOR_TOKEN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="圆角">
              <InputUnit v-model={formData['borderRadius']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="边框宽度">
              <InputUnit v-model={formData['borderWidth']} />
            </Field>
          </div>
          <div class={pairClass}>
            <Field label="边框样式">
              <ElSelect
                modelValue={(formData['borderStyle'] as string) || 'none'}
                onUpdate:modelValue={(value: any) => (formData['borderStyle'] = value)}
                options={BORDER_STYLE_OPTIONS}
              />
            </Field>
            <Field label="透明度">
              <ElInputNumber
                modelValue={formData['opacity'] as number}
                min={0}
                max={1}
                step={0.05}
                controlsPosition="right"
                style={{ width: '100%' }}
                onUpdate:modelValue={(value: number | undefined) => (formData['opacity'] = value)}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="边框颜色">
              <ThemeColorInput
                modelValue={(formData['borderColor'] as string) || ''}
                onUpdateModelValue={(value: string) => (formData['borderColor'] = value)}
                options={COLOR_TOKEN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="阴影">
              <ElInput
                modelValue={(formData['boxShadow'] as string) || ''}
                placeholder="2px 2px 4px rgba(0,0,0,.2) 或 var(--shadow-md)"
                onUpdate:modelValue={(value: any) => (formData['boxShadow'] = value)}
              />
            </Field>
          </div>

          <Title label="文字" />
          <div class={rowClass}>
            <Field label="文字颜色">
              <ThemeColorInput
                modelValue={(formData['color'] as string) || ''}
                onUpdateModelValue={(value: string) => (formData['color'] = value)}
                options={COLOR_TOKEN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="字号">
              <InputUnit v-model={formData['fontSize']} />
            </Field>
          </div>
          <div class={pairClass}>
            <Field label="字重">
              <ElSelect
                clearable
                modelValue={(formData['fontWeight'] as string) || undefined}
                onUpdate:modelValue={(value: any) => (formData['fontWeight'] = value)}
                options={FONT_WEIGHT_OPTIONS}
                placeholder="默认"
              />
            </Field>
            <Field label="对齐">
              <ElSelect
                modelValue={(formData['textAlign'] as string) || ''}
                onUpdate:modelValue={(value: any) => (formData['textAlign'] = value)}
                options={TEXT_ALIGN_OPTIONS}
              />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="行高">
              <InputUnit v-model={formData['lineHeight']} />
            </Field>
          </div>
          <div class={rowClass}>
            <Field label="字距">
              <InputUnit v-model={formData['letterSpacing']} />
            </Field>
          </div>

          <Title label="自定义 CSS" />
          <div class={rowClass}>
            <div class={cardClass}>
              <button
                type="button"
                class={cssToggleClass}
                aria-expanded={cssOpen.value}
                onClick={() => (cssOpen.value = !cssOpen.value)}
              >
                <span class="flex items-center gap-1.5 min-w-0">
                  <Code2 size={13} strokeWidth={1.9} class="shrink-0 text-foreground-secondary" />
                  <span class="overflow-hidden text-ellipsis whitespace-nowrap">作用域样式</span>
                  {cssEdited.value ? <span class="shrink-0 w-1.5 h-1.5 rounded-full bg-primary" /> : null}
                </span>
                <ChevronDown
                  size={14}
                  strokeWidth={1.9}
                  class={cn(
                    'shrink-0 text-foreground-secondary transition-transform duration-150',
                    cssOpen.value ? 'rotate-180' : '',
                  )}
                />
              </button>
              {cssOpen.value ? (
                <div class="border-t border-border-light">
                  <CodeEditor
                    language="css"
                    height="180px"
                    modelValue={scopeCss}
                    onUpdate:modelValue={onUpdateScopeCss}
                  />
                </div>
              ) : null}
            </div>
            <div class={cn(hintClass, 'mt-1.5')}>
              只作用于当前组件；CSS 变量与样式面板共用同一套 token，保存时一并写入。
            </div>
          </div>
        </div>
      );
    };
  },
});
