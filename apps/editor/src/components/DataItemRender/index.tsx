import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElTag, ElTooltip } from 'element-plus';
import { css } from '@emotion/css';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { Button } from '@free-code/ui';

/** hover 时浮出的操作按钮区域 */
const hoverZoneClass = 'data-item-hover-zone';

const row = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px 10px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '8px',
  background: 'var(--background-color-white)',
  transition: 'border-color .15s, background-color .15s, box-shadow .15s',
  '&:hover': {
    borderColor: 'color-mix(in srgb, var(--primary-color) 35%, var(--border-color-light))',
    background: 'var(--background-color-subtle)',
  },
  [`&:hover .${hoverZoneClass}`]: { opacity: 1 },
});
const checkRow = css({
  cursor: 'pointer',
  transition: 'background-color .15s',
  '&:hover': { background: 'var(--background-color-hover)' },
});
const content = css({ flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '2px' });
const nameLine = css({ display: 'flex', alignItems: 'center', gap: '4px', minWidth: '0' });
const nameText = css({
  fontSize: '13px',
  lineHeight: '18px',
  color: 'var(--foreground-color)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: 'color .15s',
  '&:hover': { color: 'var(--primary-color)' },
});
const descText = css({
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});
const hoverZone = css({
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  display: 'flex',
  alignItems: 'center',
  paddingRight: '8px',
  paddingLeft: '56px',
  borderRadius: '0 7px 7px 0',
  opacity: 0,
  transition: 'opacity .15s ease',
  pointerEvents: 'none',
  background: 'linear-gradient(to left, var(--background-color-subtle) 55%, transparent)',
  '& > *': { pointerEvents: 'auto' },
});
const badgeCss = css({
  flexShrink: 0,
  cursor: 'pointer',
  userSelect: 'none',
  '&:active': { opacity: 0.8 },
});

/** 行内附加标签（列表徽标用：拦截器生效链统计，可点击直达对应编辑） */
export interface DataItemBadge {
  label: string;
  title?: string;
  color?: string;
  bg?: string;
  onClick?: () => void;
}

/**
 * 通用配置项行渲染器。
 * 封装左侧三个面板（字典/变量/数据源）的列表行 UI：拖拽把手 + 多选勾选 + 名称标签 + 备注 + hover 浮出编辑/查看按钮。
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
    onNameClick: { type: Function as PropType<(event: MouseEvent) => void> },
    onEdit: { type: Function as PropType<() => void>, required: true },
    /** 名称后的附加标签（徽标） */
    extraTags: { type: Array as PropType<DataItemBadge[]>, default: () => [] },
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
        {({ drag }: { drag: (element: any) => void }) => (
          <div
            class={`${row}${props.multiMode ? ` ${checkRow}` : ''}`}
            onClick={props.multiMode ? props.onToggleCheck : undefined}
          >
            {!props.multiMode ? <DragHandle drag={drag} /> : null}
            {props.multiMode ? <ElCheckbox modelValue={props.checked} style={{ pointerEvents: 'none' }} /> : null}
            <div class={content}>
              <div class={nameLine}>
                <ElTooltip
                  content={props.name}
                  effect="dark"
                  placement="top"
                  show-after={300}
                  style={{ flex: '1', minWidth: '0' }}
                >
                  <span
                    class={nameText}
                    onClick={
                      props.onNameClick
                        ? (event: MouseEvent) => {
                            event.stopPropagation();
                            props.onNameClick!(event);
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
                {props.extraTags.map((badge) => (
                  <ElTooltip
                    key={badge.label}
                    content={badge.title || badge.label}
                    effect="dark"
                    placement="top"
                    show-after={200}
                  >
                    <ElTag
                      size="small"
                      class={badgeCss}
                      style={badge.color ? { color: badge.color, background: badge.bg || 'transparent' } : undefined}
                      onClick={(event: MouseEvent) => {
                        if (badge.onClick) {
                          event.stopPropagation();
                          badge.onClick();
                        }
                      }}
                    >
                      {badge.label}
                    </ElTag>
                  </ElTooltip>
                ))}
              </div>
              {props.description ? (
                <ElTooltip content={props.description} effect="dark" placement="top" show-after={300}>
                  <div class={descText}>{props.description}</div>
                </ElTooltip>
              ) : null}
            </div>
            {!props.multiMode ? (
              <div class={`${hoverZone} ${hoverZoneClass}`}>
                {props.isReference ? (
                  <Button size="small" plain onClick={() => props.onEdit()}>
                    查看
                  </Button>
                ) : (
                  <Button size="small" onClick={() => props.onEdit()}>
                    编辑
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        )}
      </SortableRow>
    );
  },
});
