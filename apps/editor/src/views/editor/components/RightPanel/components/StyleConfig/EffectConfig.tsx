import { computed, defineComponent } from 'vue';
import {
  ElCollapse,
  ElCollapseItem,
  ElColorPicker,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElInput,
  ElOption,
  ElSelect,
  ElSwitch,
  ElTooltip,
} from 'element-plus';
import { ArrowDown, ArrowUp, Delete, MoreFilled, Plus, VideoPlay } from '@element-plus/icons-vue';
import { playEffectOnce } from '@free-code/components';
import { useEditorStore } from '@free-code/store';
import {
  EFFECT_PRESET_META,
  EFFECT_TOKEN_DEFS,
  isEffectType,
  type EffectConfig,
  type EffectTokenKey,
  type EffectType,
} from '@free-code/types';
import { Title } from '../common';
import { Button } from '@free-code/ui';

const rootClass = 'pb-2';

const toolbarClass = 'flex flex-wrap gap-2 px-4 pb-2';

const cardClass =
  'mx-4 mb-2 border border-[var(--el-border-color-lighter)] rounded-lg bg-[var(--el-bg-color)] overflow-hidden';

const cardHeaderClass = [
  // 右栏默认只有窗口的 17%（约 330px）：标题独占剩余宽度并省略，开关 / 操作固定在右侧，
  // 再多按钮也不会把标题挤成竖排。
  'flex items-center gap-2 px-2.5 py-[5px] bg-[var(--el-fill-color-lighter)] border-b border-[var(--el-border-color-lighter)]',
  '[&_.effect-title]:flex-1 [&_.effect-title]:min-w-0 [&_.effect-title]:overflow-hidden [&_.effect-title]:text-ellipsis [&_.effect-title]:whitespace-nowrap [&_.effect-title]:text-[13px] [&_.effect-title]:font-semibold',
  '[&_.effect-controls]:shrink-0 [&_.effect-controls]:flex [&_.effect-controls]:items-center [&_.effect-controls]:gap-0.5',
  // 文字按钮默认的横向内边距在窄栏里太占地方，收紧但不影响点击热区高度
  '[&_.el-button]:m-0! [&_.el-button]:px-1!',
].join(' ');

const cardBodyClass = 'flex flex-col gap-2 p-2.5';

const tokenRowClass = [
  'flex items-center gap-2',
  '[&_.token-label]:shrink-0 [&_.token-label]:w-21 [&_.token-label]:text-[12px] [&_.token-label]:text-[var(--el-text-color-regular)]',
].join(' ');

const fieldClass = 'flex flex-col gap-1 min-w-0';

const fieldLabelClass = 'text-[12px] leading-4 text-[var(--el-text-color-secondary)]';

const dangerItemClass = 'text-[var(--el-color-danger)]';

const hintClass = 'px-4 pb-2 text-[12px] leading-[1.6] text-[var(--el-text-color-secondary)]';

const TOKEN_DEF_MAP = new Map(EFFECT_TOKEN_DEFS.map((def) => [def.key, def]));

const createEffectConfig = (type: EffectType): EffectConfig =>
  type === 'ripple'
    ? { type: 'ripple', enabled: true, trigger: 'pointerdown' }
    : { type: 'glowBorder', enabled: true, trigger: 'always' };

const cloneEffects = (effects: EffectConfig[]): EffectConfig[] =>
  effects.map((effect) => ({ ...effect, tokens: effect.tokens ? { ...effect.tokens } : undefined }));

/**
 * 元素交互效果：水波纹 / 边框流光。
 * 只写 `config.effects`，播放时机由渲染层的 `vEffect` 决定（编辑态关闭、预览态开启）。
 */
export default defineComponent({
  name: 'EffectConfig',
  setup() {
    const editorStore = useEditorStore();

    const effects = computed<EffectConfig[]>(() => {
      const configured = editorStore.selectElementMap?.config.effects;
      return Array.isArray(configured) ? configured : [];
    });

    const usedTypes = computed(() => new Set(effects.value.map((effect) => effect.type)));

    const updateEffects = (nextEffects: EffectConfig[]) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.setElementEffects(elementId, nextEffects.length ? nextEffects : undefined);
    };

    const addEffect = (type: EffectType) => {
      if (usedTypes.value.has(type)) return;
      updateEffects([...cloneEffects(effects.value), createEffectConfig(type)]);
    };

    const removeEffect = (index: number) => {
      const nextEffects = cloneEffects(effects.value);
      nextEffects.splice(index, 1);
      updateEffects(nextEffects);
    };

    const moveEffect = (index: number, offset: number) => {
      const targetIndex = index + offset;
      if (targetIndex < 0 || targetIndex >= effects.value.length) return;
      const nextEffects = cloneEffects(effects.value);
      [nextEffects[index], nextEffects[targetIndex]] = [nextEffects[targetIndex], nextEffects[index]];
      updateEffects(nextEffects);
    };

    const patchEffect = (index: number, patch: Partial<EffectConfig>) => {
      const nextEffects = cloneEffects(effects.value);
      nextEffects[index] = { ...nextEffects[index], ...patch } as EffectConfig;
      updateEffects(nextEffects);
    };

    const setTokenOverride = (index: number, key: EffectTokenKey, value: string) => {
      const nextEffects = cloneEffects(effects.value);
      const tokens: Partial<Record<EffectTokenKey, string>> = { ...(nextEffects[index].tokens || {}) };
      if (value) tokens[key] = value;
      else delete tokens[key];
      nextEffects[index].tokens = Object.keys(tokens).length ? tokens : undefined;
      updateEffects(nextEffects);
    };

    const playEffect = (effect: EffectConfig) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      const target = document.querySelector(`[data-id="${CSS.escape(elementId)}"]`);
      if (target instanceof HTMLElement) playEffectOnce(target, effect);
    };

    const handleEffectCommand = (command: string, index: number) => {
      if (command === 'up') moveEffect(index, -1);
      else if (command === 'down') moveEffect(index, 1);
      else if (command === 'remove') removeEffect(index);
    };

    const renderTrigger = (effect: EffectConfig, index: number) => {
      if (effect.type !== 'glowBorder') return null;
      return (
        <div class={fieldClass}>
          <span class={fieldLabelClass}>触发方式</span>
          <ElSelect
            size="small"
            modelValue={effect.trigger || 'always'}
            style={{ width: '100%' }}
            onChange={(value: string) => patchEffect(index, { trigger: value === 'hover' ? 'hover' : 'always' })}
          >
            <ElOption label="常亮" value="always" />
            <ElOption label="悬浮" value="hover" />
          </ElSelect>
        </div>
      );
    };

    const renderTokenOverrides = (effect: EffectConfig, index: number) => {
      if (!isEffectType(effect.type)) return null;
      const meta = EFFECT_PRESET_META[effect.type];
      return (
        <ElCollapse class="px-2.5 pb-2">
          <ElCollapseItem name={`tokens-${index}`} title="参数覆盖">
            <div class={cardBodyClass}>
              {meta.tokenKeys.map((key) => {
                const def = TOKEN_DEF_MAP.get(key);
                const value = effect.tokens?.[key] || '';
                return (
                  <div key={key} class={tokenRowClass}>
                    <span class="token-label">{def?.label || key}</span>
                    <ElInput
                      modelValue={value}
                      placeholder={def ? `默认 ${def.defaultLight}` : '留空继承'}
                      clearable
                      onUpdate:modelValue={(nextValue: string) => setTokenOverride(index, key, nextValue)}
                    />
                    {def?.type === 'color' && (
                      <ElColorPicker
                        class="w-8 shrink-0"
                        modelValue={value}
                        onUpdate:modelValue={(nextValue: string | null) =>
                          setTokenOverride(index, key, nextValue || '')
                        }
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </ElCollapseItem>
        </ElCollapse>
      );
    };

    return () => (
      <div class={rootClass}>
        <Title label="交互效果" />
        <div class={toolbarClass}>
          {(['ripple', 'glowBorder'] as EffectType[]).map((type) => (
            <Button
              key={type}
              size="small"
              plain
              icon={Plus}
              disabled={usedTypes.value.has(type)}
              onClick={() => addEffect(type)}
            >
              {EFFECT_PRESET_META[type].label}
            </Button>
          ))}
        </div>

        {effects.value.length === 0 && <div class={hintClass}>暂未配置效果。添加后立即在画布生效。</div>}

        {effects.value.map((effect, index) => (
          <div key={`${effect.type}-${index}`} class={cardClass}>
            <div class={cardHeaderClass}>
              <span class="effect-title" title={EFFECT_PRESET_META[effect.type].label}>
                {EFFECT_PRESET_META[effect.type].label}
              </span>
              <span class="effect-controls">
                <ElTooltip content="在画布上播放一次" placement="top">
                  <Button size="small" text icon={VideoPlay} onClick={() => playEffect(effect)}>
                    试玩
                  </Button>
                </ElTooltip>
                <ElSwitch
                  size="small"
                  modelValue={effect.enabled !== false}
                  onChange={(value: string | number | boolean) => patchEffect(index, { enabled: Boolean(value) })}
                />
                <ElDropdown trigger="click" onCommand={(command: string) => handleEffectCommand(command, index)}>
                  {{
                    default: () => <Button size="small" text icon={MoreFilled} />,
                    dropdown: () => (
                      <ElDropdownMenu>
                        <ElDropdownItem command="up" icon={ArrowUp} disabled={index === 0}>
                          上移
                        </ElDropdownItem>
                        <ElDropdownItem command="down" icon={ArrowDown} disabled={index === effects.value.length - 1}>
                          下移
                        </ElDropdownItem>
                        <ElDropdownItem command="remove" icon={Delete} divided>
                          <span class={dangerItemClass}>删除</span>
                        </ElDropdownItem>
                      </ElDropdownMenu>
                    ),
                  }}
                </ElDropdown>
              </span>
            </div>
            <div class={cardBodyClass}>
              {renderTrigger(effect, index)}
              <div class={hintClass} style={{ padding: 0 }}>
                {effect.type === 'ripple'
                  ? '在元素上按下时从指针位置扩散；键盘 Enter / Space 从中心触发。'
                  : '沿元素边框绘制旋转流光，可设为常亮或悬浮显示。'}
              </div>
            </div>
            {renderTokenOverrides(effect, index)}
          </div>
        ))}

        <div class={hintClass}>配置后立即在画布生效；水波纹跟随指针点击，流光可按常亮 / 悬浮显示。配置随页面保存。</div>
      </div>
    );
  },
});
