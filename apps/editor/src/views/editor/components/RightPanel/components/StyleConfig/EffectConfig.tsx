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
import { ArrowDown, ArrowUp, Delete } from '@element-plus/icons-vue';
import { Ellipsis, Play, Plus } from '@free-code/icons';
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
import { Title, addButtonClass, iconButtonClass } from '../common';
import { confirmDelete } from '@/utils/confirm';

const rootClass = 'pb-1';

const toolbarClass = 'grid grid-cols-2 gap-2 px-4 pb-3';

const cardClass = 'mx-4 mb-2.5 border border-border-light rounded-lg bg-background-white overflow-hidden';

const cardHeaderClass = 'flex items-center gap-2 h-8 px-2.5 bg-background-subtle border-b border-border-light';

const cardTitleClass =
  'flex-1 min-w-0 overflow-hidden text-[12.5px] font-semibold leading-4 text-foreground text-ellipsis whitespace-nowrap';

const cardControlsClass = 'shrink-0 flex items-center gap-0.5';

const cardBodyClass = 'flex flex-col gap-2 p-2.5';

const fieldClass = 'flex flex-col gap-1 min-w-0';

const fieldLabelClass = 'text-[12px] leading-4 text-foreground-secondary';

const tokenRowClass = 'flex items-center gap-2 min-w-0';

const tokenLabelClass = 'shrink-0 w-16 text-[12px] text-foreground-secondary';

const hintClass = 'px-4 pb-3 text-[11.5px] leading-[1.6] text-foreground-secondary';

const bodyHintClass = 'text-[11px] leading-[1.55] text-foreground-disabled';

const dangerItemClass = 'text-danger';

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

    const handleEffectCommand = async (command: string, effectIndex: number) => {
      if (command === 'up') moveEffect(effectIndex, -1);
      else if (command === 'down') moveEffect(effectIndex, 1);
      else if (command === 'remove') {
        const effect = effects.value[effectIndex];
        if (!effect) return;
        const ok = await confirmDelete(`确定删除「${EFFECT_PRESET_META[effect.type].label}」效果吗？`);
        if (!ok) return;
        removeEffect(effectIndex);
      }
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
        <div class="border-t border-border-light">
          <ElCollapse>
            <ElCollapseItem name={`tokens-${index}`} title="参数覆盖">
              <div class={cardBodyClass}>
                {meta.tokenKeys.map((key) => {
                  const def = TOKEN_DEF_MAP.get(key);
                  const value = effect.tokens?.[key] || '';
                  return (
                    <div key={key} class={tokenRowClass}>
                      <span class={tokenLabelClass}>{def?.label || key}</span>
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
        </div>
      );
    };

    return () => (
      <div class={rootClass}>
        <Title label="交互效果" />
        <div class={toolbarClass}>
          {(['ripple', 'glowBorder'] as EffectType[]).map((type) => (
            <button
              key={type}
              type="button"
              class={addButtonClass}
              disabled={usedTypes.value.has(type)}
              title={usedTypes.value.has(type) ? '已添加' : `添加${EFFECT_PRESET_META[type].label}`}
              onClick={() => addEffect(type)}
            >
              <Plus size={13} strokeWidth={2} />
              {EFFECT_PRESET_META[type].label}
            </button>
          ))}
        </div>

        {effects.value.length === 0 && <div class={hintClass}>暂未配置效果。添加后立即在画布生效。</div>}

        {effects.value.map((effect, index) => (
          <div key={`${effect.type}-${index}`} class={cardClass}>
            <div class={cardHeaderClass}>
              <span class={cardTitleClass} title={EFFECT_PRESET_META[effect.type].label}>
                {EFFECT_PRESET_META[effect.type].label}
              </span>
              <span class={cardControlsClass}>
                <ElTooltip content="在画布上播放一次" placement="top">
                  <button
                    type="button"
                    class={iconButtonClass}
                    aria-label="在画布上播放一次"
                    onClick={() => playEffect(effect)}
                  >
                    <Play size={13} strokeWidth={1.9} />
                  </button>
                </ElTooltip>
                <ElSwitch
                  size="small"
                  modelValue={effect.enabled !== false}
                  onChange={(value: string | number | boolean) => patchEffect(index, { enabled: Boolean(value) })}
                />
                <ElDropdown trigger="click" onCommand={(command: string) => handleEffectCommand(command, index)}>
                  {{
                    default: () => (
                      <button type="button" class={iconButtonClass} aria-label="更多操作">
                        <Ellipsis size={14} strokeWidth={1.9} />
                      </button>
                    ),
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
              <div class={bodyHintClass}>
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
