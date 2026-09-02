import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElCheckbox, ElTag, ElTooltip } from 'element-plus';
import { css, cx } from '@emotion/css';
import { SortableRow } from '@/components/SortableRow';

/* ── 行容器 ── */
const rowCls = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  padding: '8px 12px',
  border: '1px solid var(--border-color)',
  borderRadius: '4px',
  cursor: 'default',
  transition: 'background 0.2s, box-shadow 0.2s',
  '&:hover': {
    background: 'rgba(0, 0, 0, 0.02)',
    boxShadow: '0 0 0 1px var(--el-color-primary-light-7)',
  },
});
const checkRowCls = css({
  cursor: 'pointer',
  '&:hover': { background: 'rgba(0, 0, 0, 0.04)' },
});

/* ── 左右悬浮遮罩 ── */
const overlayBase = css({
  position: 'absolute',
  top: 0,
  bottom: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.2s',
  zIndex: 2,
});
const leftOverlay = css({
  left: 0,
  width: '36px',
  background: 'linear-gradient(to right, var(--el-bg-color, #fff) 50%, transparent)',
  borderRadius: '4px 0 0 4px',
});
const rightOverlay = css({
  right: 0,
  paddingRight: '8px',
  paddingLeft: '24px',
  background: 'linear-gradient(to left, var(--el-bg-color, #fff) 50%, transparent)',
  borderRadius: '0 4px 4px 0',
});

/* ── hover 行时显示两侧 ── */
const rowHoverCls = css({
  '&:hover .dio-left': { opacity: 1, pointerEvents: 'auto' },
  '&:hover .dio-right': { opacity: 1, pointerEvents: 'auto' },
});

/* ── 内容区 ── */
const contentCls = css({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
});
const nameLineCls = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  minWidth: 0,
});
const nameTextCls = css({
  fontSize: '13px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  '&:hover': { color: 'var(--el-color-primary)' },
});
const descTextCls = css({
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
  lineHeight: 1.2,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

/* ── 拖拽把手图标 ── */
const dragIconCls = css({
  cursor: 'grab',
  color: 'var(--el-text-color-placeholder)',
  fontSize: '16px',
  lineHeight: 1,
  userSelect: 'none',
  '&:active': { cursor: 'grabbing' },
});

/**
 * 通用配置项行渲染器。
 * hover 时左侧显示拖拽把手、右侧显示操作按钮，均以 absolute 悬浮，
 * 背景用渐变遮罩过渡，视觉上不挤压内容区。
 */
export default defineComponent({
  name: 'DataItemRender',
  props: {
    sortType: { type: String, required: true },
    index: { type: Number, required: true },
    draggable: { type: Boolean, default: false },
    onReorder: { type: Function as PropType<(from: number, to: number) => void>, required: true },

    name: { type: String, required: true },
    tag: { type: String, default: '' },
    description: { type: String, default: '' },
    isReference: { type: Boolean, default: false },

    multiMode: { type: Boolean, default: false },
    checked: { type: Boolean, default: false },
    onToggleCheck: { type: Function as PropType<() => void> },
    onNameClick: { type: Function as PropType<(e: MouseEvent) => void> },
    onEdit: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => (
      <SortableRow
        key={props.name}
        type={props.sortType}
        index={props.index}
        draggable={props.draggable}
        onReorder={props.onReorder}
      >
        {({ drag }: { drag: (el: any) => void }) => (
          <div
            class={cx(rowCls, rowHoverCls, props.multiMode && checkRowCls)}
            onClick={props.multiMode ? props.onToggleCheck : undefined}
          >
            {/* 左侧悬浮：拖拽把手 */}
            <div class={cx(overlayBase, leftOverlay, 'dio-left')}>
              <span ref={(el) => el && drag(el)} class={dragIconCls}>
                ⠿
              </span>
            </div>

            {/* 多选勾选 */}
            {props.multiMode ? (
              <ElCheckbox
                modelValue={props.checked}
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', zIndex: 3 }}
              />
            ) : null}

            {/* 内容 */}
            <div class={contentCls}>
              <div class={nameLineCls}>
                <ElTooltip
                  content={props.name}
                  effect="dark"
                  placement="top"
                  show-after={300}
                  style={{ flex: '1', minWidth: '0' }}
                >
                  <span
                    class={nameTextCls}
                    onClick={
                      props.onNameClick
                        ? (e: MouseEvent) => {
                            e.stopPropagation();
                            props.onNameClick!(e);
                          }
                        : undefined
                    }
                  >
                    {props.name}
                  </span>
                </ElTooltip>
                {props.tag ? (
                  <ElTag size="small" type="info">
                    {props.tag}
                  </ElTag>
                ) : null}
                {props.isReference ? (
                  <ElTag size="small" type="warning">
                    引用
                  </ElTag>
                ) : null}
              </div>
              {props.description ? (
                <ElTooltip content={props.description} effect="dark" placement="top" show-after={300}>
                  <div class={descTextCls}>{props.description}</div>
                </ElTooltip>
              ) : null}
            </div>

            {/* 右侧悬浮：操作按钮 */}
            {!props.multiMode ? (
              <div class={cx(overlayBase, rightOverlay, 'dio-right')}>
                {props.isReference ? (
                  <ElButton size="small" plain onClick={() => props.onEdit()}>
                    查看
                  </ElButton>
                ) : (
                  <ElButton size="small" onClick={() => props.onEdit()}>
                    编辑
                  </ElButton>
                )}
              </div>
            ) : null}
          </div>
        )}
      </SortableRow>
    );
  },
});
