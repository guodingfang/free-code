import { defineComponent } from 'vue';
import { ElTooltip } from 'element-plus';
import { css } from '@emotion/css';
import { Eye, Palette, Rocket, Save, Sparkles } from '@free-code/icons';
import { Button, IconButton } from '@free-code/ui';
import { ThemesPopover } from '@free-code/ui/src/Themes';
import UserChip from './UserChip';
import { dividerClass } from '../styles';

const actionsClass = css({ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 });

/** AI 助手入口：主色渐变 + 图标，和普通描边按钮区分开，一眼能找到 */
const assistantButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  height: '32px',
  padding: '0 12px',
  border: '1px solid var(--el-color-primary-light-7)',
  borderRadius: '6px',
  background: 'linear-gradient(135deg, var(--el-color-primary-light-9), var(--el-color-primary-light-8))',
  color: 'var(--primary-color)',
  fontFamily: 'inherit',
  fontSize: '13px',
  fontWeight: 500,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: 'border-color .15s, box-shadow .15s',
  '&:hover': {
    borderColor: 'var(--el-color-primary-light-5)',
    boxShadow: '0 2px 8px var(--el-color-primary-light-8)',
  },
});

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
  },
  emits: ['preview', 'save', 'publish', 'openAssistant'],
  setup(props, { emit }) {
    return () => (
      <div class={actionsClass}>
        {props.pageId ? (
          <>
            <ElTooltip content="在新窗口预览页面" placement="bottom" show-after={300}>
              <Button icon={Eye} onClick={() => emit('preview')}>
                预览
              </Button>
            </ElTooltip>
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

        <ElTooltip content="AI 助手：描述需求，让它帮你搭建页面" placement="bottom" show-after={300}>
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
