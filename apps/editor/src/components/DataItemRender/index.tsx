import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElPopover, ElTag, ElTooltip } from 'element-plus';
import { cn } from '@/utils/cn';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { Button } from '@free-code/ui';

const row =
  'group relative flex items-center gap-2 px-2.5 py-2 border border-border-light rounded-lg bg-background-white transition-[border-color,background-color,box-shadow] duration-150 hover:border-[color-mix(in_srgb,var(--primary-color)_35%,var(--border-color-light))] hover:bg-background-subtle';
const checkRow = 'cursor-pointer transition-[background-color] duration-150 hover:bg-background-hover';
const content = 'flex-1 min-w-0 flex flex-col gap-1';
const nameLine = 'flex items-center gap-1 min-w-0';
/** 次行：备注（可截断）+ 徽标，徽标不再和名称抢宽度 */
const metaLine = 'flex items-center gap-1.5 min-w-0';
const badgeLine = 'flex items-center gap-1 shrink-0';
const nameText = 'text-[13px] leading-[18px] text-foreground overflow-hidden text-ellipsis whitespace-nowrap';
const nameClickable =
  'cursor-pointer transition-[color] duration-150 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus';
const descText =
  'flex-1 min-w-0 text-[12px] leading-4 text-foreground-secondary overflow-hidden text-ellipsis whitespace-nowrap';
const hoverZone =
  'absolute top-0 right-0 bottom-0 flex items-center pr-2 pl-14 rounded-r-lg opacity-0 transition-opacity duration-150 pointer-events-none bg-[linear-gradient(to_left,var(--background-color-subtle)_55%,transparent)] group-hover:opacity-100 [&>*]:pointer-events-auto';
/** 徽标压到 18px 高：次行跟备注同高，两行行也不会比原来的单行+备注更松 */
const badgeCss = 'shrink-0 cursor-pointer select-none active:opacity-80 h-[18px]! px-1.5! text-[11px]! leading-[16px]!';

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
    /** hover 预览：返回变量默认值 / 字典条目等详情；不传则保持行内原样 */
    hoverDetail: { type: Function as PropType<() => any>, default: undefined },

    multiMode: { type: Boolean, default: false },
    checked: { type: Boolean, default: false },
    onToggleCheck: { type: Function as PropType<() => void> },
    onNameClick: { type: Function as PropType<(event: Event) => void> },
    onEdit: { type: Function as PropType<() => void>, required: true },
    /** 名称后的附加标签（徽标） */
    extraTags: { type: Array as PropType<DataItemBadge[]>, default: () => [] },
  },
  setup(props) {
    return () => {
      // 多选态整行是勾选操作，悬浮详情卡会挡手
      const hoverDetail = props.multiMode ? undefined : props.hoverDetail;
      const contentNode = (
        <div class={content}>
          <div class={nameLine}>
            <ElTooltip
              content={props.name}
              effect="dark"
              placement="top"
              show-after={300}
              disabled={Boolean(hoverDetail)}
              style={{ flex: '1', minWidth: '0' }}
            >
              <span
                class={cn(nameText, props.onNameClick && nameClickable)}
                role={props.onNameClick ? 'button' : undefined}
                tabindex={props.onNameClick ? 0 : undefined}
                onClick={
                  props.onNameClick
                    ? (event: MouseEvent) => {
                        event.stopPropagation();
                        props.onNameClick!(event);
                      }
                    : undefined
                }
                onKeydown={(event: KeyboardEvent) => {
                  if (!props.onNameClick || (event.key !== 'Enter' && event.key !== ' ')) return;
                  event.preventDefault();
                  event.stopPropagation();
                  props.onNameClick(event);
                }}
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
          {/* 徽标与备注放在次行：名称始终独占首行，不会因为类型 / 变量 / 拦截器标签被挤没 */}
          {props.description || props.extraTags.length ? (
            <div class={metaLine}>
              {props.description ? (
                <ElTooltip
                  content={props.description}
                  effect="dark"
                  placement="top"
                  show-after={300}
                  disabled={Boolean(hoverDetail)}
                >
                  <div class={descText}>{props.description}</div>
                </ElTooltip>
              ) : null}
              {props.extraTags.length ? (
                <div class={badgeLine}>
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
                          // 多选态整行就是勾选操作：徽标不再抢点击，点上去等同点行
                          if (props.multiMode || !badge.onClick) return;
                          event.stopPropagation();
                          badge.onClick();
                        }}
                      >
                        {badge.label}
                      </ElTag>
                    </ElTooltip>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      );
      // 详情卡挂在内容列上而不是整行：拖拽把手和 hover 操作按钮不触发预览；
      // 内层名称 / 备注 tooltip 要禁用，否则会和详情卡叠在一起。
      // persistent=false：字典条目可能几百条，不能给每行都常驻渲染一份隐藏内容。
      const contentSlot = hoverDetail ? (
        <ElPopover trigger="hover" placement="right-start" width={320} showAfter={300} persistent={false}>
          {{
            reference: () => contentNode,
            default: () => hoverDetail(),
          }}
        </ElPopover>
      ) : (
        contentNode
      );
      return (
        <SortableRow
          key={props.name}
          type={props.sortType}
          index={props.index}
          draggable={props.draggable}
          onReorder={props.onReorder}
        >
          {({ drag }: { drag: (element: any) => void }) => (
            <div
              class={cn(row, props.multiMode && checkRow)}
              onClick={props.multiMode ? props.onToggleCheck : undefined}
            >
              {!props.multiMode ? <DragHandle drag={drag} /> : null}
              {props.multiMode ? <ElCheckbox modelValue={props.checked} style={{ pointerEvents: 'none' }} /> : null}
              {contentSlot}
              {!props.multiMode ? (
                <div class={hoverZone}>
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
    };
  },
});
