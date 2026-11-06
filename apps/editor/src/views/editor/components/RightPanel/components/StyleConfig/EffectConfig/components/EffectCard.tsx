import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElOption, ElSelect, ElSwitch, ElTooltip } from 'element-plus';
import { ArrowDown, ArrowUp, Delete } from '@element-plus/icons-vue';
import { Ellipsis, Play } from '@free-code/icons';
import { EFFECT_PRESET_META } from '@free-code/types';
import type { EffectConfig, EffectType } from '@free-code/types';
import { iconButtonClass } from '../../../common';
import type { EffectsApi } from '../composables/useEffects';
import {
  bodyHintClass,
  cardBodyClass,
  cardClass,
  cardControlsClass,
  cardHeaderClass,
  cardTitleClass,
  dangerItemClass,
} from '../styles';
import TokenOverrideRows from './TokenOverrideRows';

/** 只有常亮 / 悬浮两态的预设在卡片里给出触发方式选择 */
const TRIGGER_SELECT_TYPES = new Set<EffectType>(['glowBorder', 'pulseGlow']);

const EFFECT_HINTS: Record<EffectType, string> = {
  ripple: '在元素上按下时从指针位置扩散；键盘 Enter / Space 从中心触发。',
  glowBorder: '沿元素边框绘制旋转流光，可设为常亮或悬浮显示。',
  hoverLift: '指针悬停时元素向上抬升并加深投影，移开后回落。',
  sheen: '指针悬停时一道高光斜扫过元素表面，适合按钮、卡片。',
  spotlight: '指针在元素上移动时，光斑跟随指针位置；移出后淡出。',
  pulseGlow: '沿元素轮廓做呼吸式光晕，可设为常亮或悬浮时亮起。',
};

/** 单个交互效果卡片：播放一次、启停、上移/下移/删除与参数覆盖 */
export default defineComponent({
  name: 'EffectCard',
  props: {
    api: { type: Object as PropType<EffectsApi>, required: true },
    effect: { type: Object as PropType<EffectConfig>, required: true },
    index: { type: Number, required: true },
  },
  setup(props) {
    const renderTrigger = () => {
      if (!TRIGGER_SELECT_TYPES.has(props.effect.type)) return null;
      return (
        <ElSelect
          size="small"
          modelValue={props.effect.trigger || 'always'}
          aria-label="触发方式"
          style={{ width: '68px', flexShrink: 0 }}
          onChange={(value: string) =>
            props.api.patchEffect(props.index, { trigger: value === 'hover' ? 'hover' : 'always' })
          }
        >
          <ElOption label="常亮" value="always" />
          <ElOption label="悬浮" value="hover" />
        </ElSelect>
      );
    };

    return () => (
      <div class={cardClass}>
        <div class={cardHeaderClass}>
          <span class={cardTitleClass} title={EFFECT_PRESET_META[props.effect.type].label}>
            {EFFECT_PRESET_META[props.effect.type].label}
          </span>
          {renderTrigger()}
          <span class={cardControlsClass}>
            <ElTooltip content="在画布上播放一次" placement="top">
              <button
                type="button"
                class={iconButtonClass}
                aria-label="在画布上播放一次"
                onClick={() => props.api.playEffect(props.effect)}
              >
                <Play size={13} strokeWidth={1.9} />
              </button>
            </ElTooltip>
            <ElSwitch
              size="small"
              modelValue={props.effect.enabled !== false}
              onChange={(value: string | number | boolean) =>
                props.api.patchEffect(props.index, { enabled: Boolean(value) })
              }
            />
            <ElDropdown
              trigger="click"
              onCommand={(command: string) => props.api.handleEffectCommand(command, props.index)}
            >
              {{
                default: () => (
                  <button type="button" class={iconButtonClass} aria-label="更多操作">
                    <Ellipsis size={14} strokeWidth={1.9} />
                  </button>
                ),
                dropdown: () => (
                  <ElDropdownMenu>
                    <ElDropdownItem command="up" icon={ArrowUp} disabled={props.index === 0}>
                      上移
                    </ElDropdownItem>
                    <ElDropdownItem
                      command="down"
                      icon={ArrowDown}
                      disabled={props.index === props.api.effects.value.length - 1}
                    >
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
          <div class={bodyHintClass}>{EFFECT_HINTS[props.effect.type]}</div>
        </div>
        <TokenOverrideRows api={props.api} effect={props.effect} index={props.index} />
      </div>
    );
  },
});
