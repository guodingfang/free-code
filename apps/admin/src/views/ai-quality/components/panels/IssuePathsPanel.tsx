import { computed, defineComponent, PropType } from 'vue';
import ArrowRight from '~icons/lucide/arrow-right';
import Check from '~icons/lucide/check';
import { Button } from '@free-code/ui';
import { cn } from '@/utils/cn';
import { panelCardClass, panelDescClass, panelHeaderClass, panelHeaderMainClass, panelTitleClass } from '../../styles';
import { rowClass, tinyClass, valueClass } from './text';

/** 一行高频问题；`covered` / `itemStatus` 决定按钮能不能点 */
export interface IssueRow {
  item: string;
  count: number;
  covered?: boolean;
  itemStatus?: string | null;
}

/** 覆盖状态 → 灰字文案。没覆盖时返回 null（按钮保持可点） */
function coveredText(row: IssueRow): string | null {
  if (!row.covered) return null;
  if (row.itemStatus === 'active') return '已在记忆中 · 生效中';
  if (row.itemStatus === 'pending') return '已在记忆中 · 待确认';
  if (row.itemStatus === 'retired') return '已在记忆中 · 已停用（可复活）';
  return '已有记忆覆盖';
}

/**
 * 高频问题属性。
 *
 * 优先用**稳定签名**（`topIssueSignatures`）渲染：同一类问题聚成一行、`count` 才是真实频次。
 * 路径版（`topIssuePaths`）里带元素 id，每次生成都变，会把同一类问题裂成很多 count=1 的行。
 * 签名版只覆盖 12-01 之后的埋点，为空时必须回退。
 */
const IssuePathsPanel = defineComponent({
  name: 'AiQualityIssuePathsPanel',
  props: {
    items: { type: Array as PropType<IssueRow[]>, default: () => [] },
    /** 稳定签名版：优先渲染它 */
    signatures: { type: Array as PropType<IssueRow[]>, default: () => [] },
    onJump: { type: Function as PropType<(tab: string) => void>, default: undefined },
    /** 把失败签名挖成规则项（POST /quality/items/refresh）；它不产候选题 */
    onImport: { type: Function as PropType<() => void>, default: undefined },
    importing: { type: Boolean, default: false },
  },
  setup(props) {
    const usingSignatures = computed(() => props.signatures.length > 0);
    const source = computed(() => (usingSignatures.value ? props.signatures : props.items));
    const top = computed(() => source.value.slice(0, 10));
    /** 全部被覆盖时「汇入」没有意义，但也不禁用：可能还有未入库的新签名 */
    const coveredCount = computed(() => source.value.filter((row) => row.covered).length);

    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class={panelHeaderMainClass}>
            <div class="min-w-0">
              <h3 class={panelTitleClass}>高频问题属性</h3>
              <p class={panelDescClass}>
                {usingSignatures.value
                  ? '按「错误码 + 组件 + 属性路径」聚簇；前 10 类'
                  : '按错误路径统计（含元素 id，同类问题可能裂成多行）；前 10 条'}
              </p>
            </div>
          </div>
          {props.onJump ? (
            <button
              type="button"
              class="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[11.5px] text-primary"
              onClick={() => props.onJump?.('evolve')}
            >
              去记忆 →
            </button>
          ) : null}
        </header>
        <div class="mt-3 flex flex-col gap-1">
          {top.value.length === 0 ? (
            <p class={tinyClass}>窗口内没有校验问题。</p>
          ) : (
            top.value.map((row) => {
              const covered = coveredText(row);
              return (
                <div key={row.item} class={rowClass}>
                  <span
                    class="min-w-0 flex-1 truncate font-mono text-[11px] leading-4 text-foreground-secondary"
                    title={row.item}
                  >
                    {row.item}
                  </span>
                  {covered ? (
                    <span
                      class="inline-flex shrink-0 items-center gap-1 rounded-full bg-background-subtle px-2 py-[1px] text-[10.5px] leading-4 text-foreground-disabled"
                      title="已有记忆覆盖这一类问题；再点收入只会归正证据，不会新建"
                    >
                      <Check class="size-3" />
                      {covered}
                    </span>
                  ) : null}
                  <span class={valueClass}>{row.count}</span>
                </div>
              );
            })
          )}
        </div>
        {props.onImport ? (
          <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-light pt-2.5">
            <span class={cn(tinyClass, 'min-w-0 flex-1')}>
              {coveredCount.value > 0
                ? `前 ${source.value.length} 条里有 ${coveredCount.value} 条已被记忆覆盖；收入只归正证据、不重复新建。未覆盖的才会变成待处理记忆（进记忆、不进候选题）。`
                : '收入不是复制数据：挖掘器把失败聚成台账里的一条待处理记忆（进记忆、不进候选题）。同一签名已有记忆时只归正证据，不会重复新建。'}
            </span>
            <Button class="h-7! px-2.5! text-[11.5px]!" disabled={props.importing} onClick={props.onImport}>
              {props.importing ? '收入中…' : '收入记忆'}
              <ArrowRight class="size-3" />
            </Button>
          </div>
        ) : null}
      </section>
    );
  },
});

export default IssuePathsPanel;
