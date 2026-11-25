import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElTooltip } from 'element-plus';
import { ChevronDown, Eye, LogOut, Palette, Rocket, Save, Sparkles } from '@free-code/icons';
import { Button, IconButton } from '@free-code/ui/src/General';
import { ThemesPopover } from '@free-code/ui/src/Themes';
import { PREVIEW_ENV_LABELS, PREVIEW_ENVS } from '@free-code/types';
import type { PreviewEnv } from '@free-code/types';
import UserChip from './UserChip';
import { dividerClass } from '../styles';

const actionsClass = 'flex items-center gap-2 shrink-0';

/** AI 助手入口：浅主色底 + 主色描边，和普通描边按钮区分开，一眼能找到 */
const assistantButtonClass =
  'inline-flex items-center gap-1.5 h-8 px-3 border border-primary/25 rounded-md bg-primary/10 text-primary font-[inherit] text-[13px] font-medium whitespace-nowrap cursor-pointer transition-[background-color,border-color] duration-150 hover:border-primary/40 hover:bg-primary/15 active:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus';

/** 顶栏右侧操作区：页面动作 / AI 助手 / 主题 / 当前用户 */
export default defineComponent({
  name: 'HeaderActions',
  props: {
    pageId: {
      type: String,
      default: '',
    },
    saving: {
      type: Boolean,
      default: false,
    },
    publishing: {
      type: Boolean,
      default: false,
    },
    /** 可预览环境；开发环境始终在内，其余由版本指针决定 */
    previewEnvs: {
      type: Array as PropType<PreviewEnv[]>,
      default: () => ['dev'],
    },
    /** 组合组件内容编辑：只有「保存（写回资产）」与「退出」，没有页面预览 / 发布 */
    compositeEditing: { type: Boolean, default: false },
    /** 模板编辑：与组合组件同构，保存写回模板 */
    templateEditing: { type: Boolean, default: false },
  },
  emits: ['preview', 'save', 'publish', 'openAssistant', 'exitComposite', 'exitTemplate'],
  setup(props, { emit }) {
    return () => (
      <div class={actionsClass}>
        {/* 资产编辑（组合组件 / 模板）：没有工作副本、没有发布与预览，只有保存与退出 */}
        {props.compositeEditing || props.templateEditing ? (
          <>
            <ElTooltip
              content={props.templateEditing ? '保存模板（Ctrl / Cmd + S）' : '保存组件内容（Ctrl / Cmd + S）'}
              placement="bottom"
              show-after={300}
            >
              <Button icon={Save} loading={props.saving} onClick={() => emit('save')}>
                保存
              </Button>
            </ElTooltip>
            <Button
              icon={LogOut}
              onClick={() => (props.templateEditing ? emit('exitTemplate') : emit('exitComposite'))}
            >
              退出编辑
            </Button>
            <span class={dividerClass} />
          </>
        ) : null}
        {!props.compositeEditing && !props.templateEditing && props.pageId ? (
          <>
            {/* 预览按环境分：dev 读当前工作副本，test / pre / prod 读各自发布快照 */}
            <ElDropdown trigger="click" onCommand={(env: string) => emit('preview', env as PreviewEnv)}>
              {{
                default: () => (
                  <Button icon={Eye}>
                    预览
                    <ChevronDown size={14} />
                  </Button>
                ),
                dropdown: () => (
                  <ElDropdownMenu>
                    {PREVIEW_ENVS.map((env) => (
                      <ElDropdownItem key={env} command={env} disabled={!props.previewEnvs.includes(env)}>
                        {PREVIEW_ENV_LABELS[env]}环境
                      </ElDropdownItem>
                    ))}
                  </ElDropdownMenu>
                ),
              }}
            </ElDropdown>
            <ElTooltip content="保存页面（Ctrl / Cmd + S）" placement="bottom" show-after={300}>
              <Button icon={Save} loading={props.saving} disabled={props.publishing} onClick={() => emit('save')}>
                保存
              </Button>
            </ElTooltip>
            <Button
              type="primary"
              icon={Rocket}
              loading={props.publishing}
              disabled={props.saving}
              onClick={() => emit('publish')}
            >
              发布
            </Button>
            <span class={dividerClass} />
          </>
        ) : null}

        <ElTooltip content="AI 助手：描述目标，直接生成或修改页面（可多轮追问）" placement="bottom" show-after={300}>
          <button type="button" class={assistantButtonClass} onClick={() => emit('openAssistant')}>
            <Sparkles size={15} />
            <span>AI 助手</span>
          </button>
        </ElTooltip>

        <ThemesPopover>
          <IconButton size={32} tip="主题设置" placement="bottom" label="打开主题设置">
            <Palette size={16} />
          </IconButton>
        </ThemesPopover>

        <UserChip />
      </div>
    );
  },
});
