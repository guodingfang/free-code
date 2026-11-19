import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElTooltip } from 'element-plus';
import { ChevronDown, Eye, Palette, Rocket, Save, Sparkles } from '@free-code/icons';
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
  },
  emits: ['preview', 'save', 'publish', 'openAssistant'],
  setup(props, { emit }) {
    return () => (
      <div class={actionsClass}>
        {props.pageId ? (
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
