import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElInput, ElTag } from 'element-plus';
import SearchIcon from '~icons/lucide/search';
import DetailGridPanel from '@/components/DetailGridPanel';
import { formatDefault, propColumns, type PropRow } from '../constants';
import { monoTextClass, mutedClass, sectionHintClass } from '../../../styles';

export default defineComponent({
  name: 'ComponentPropsPanel',
  props: {
    rows: { type: Array as PropType<PropRow[]>, default: () => [] },
    total: { type: Number, default: 0 },
    keyword: { type: String, default: '' },
    bindingOnly: { type: Boolean, default: false },
  },
  emits: ['update:keyword', 'update:bindingOnly'],
  setup(props, { emit }) {
    const keyword = computed({
      get: () => props.keyword,
      set: (value: string) => emit('update:keyword', value),
    });
    const bindingOnly = computed({
      get: () => props.bindingOnly,
      set: (value: boolean) => emit('update:bindingOnly', value),
    });

    return () => (
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <ElInput v-model={keyword.value} size="small" clearable placeholder="筛选路径 / 控件 / 分组" class="w-64!">
            {{
              prefix: () => <SearchIcon />,
            }}
          </ElInput>
          <ElCheckbox v-model={bindingOnly.value} size="small">
            仅看可绑定
          </ElCheckbox>
          <span class={sectionHintClass}>
            共 {props.rows.length} 项{props.rows.length === props.total ? '' : ` / ${props.total}`}
          </span>
        </div>
        <DetailGridPanel columns={propColumns} data={props.rows} height={460} padded={false} hint="没有匹配的属性契约">
          {{
            pathLabel: ({ row }: { row: PropRow }) => (
              <div class="flex flex-col gap-0.5">
                <span class={monoTextClass}>{row.pathLabel}</span>
                {row.label ? <span class="text-[11px] leading-4 text-foreground">{row.label}</span> : null}
              </div>
            ),
            control: ({ row }: { row: PropRow }) => row.control || '—',
            type: ({ row }: { row: PropRow }) => <span class={mutedClass}>{row.type}</span>,
            defaultValue: ({ row }: { row: PropRow }) => {
              const formatted = formatDefault(row.default);
              return (
                <span
                  class="line-clamp-2 wrap-break-word font-mono text-[11px] leading-4 text-foreground-secondary"
                  title={formatted}
                >
                  {formatted}
                </span>
              );
            },
            enum: ({ row }: { row: PropRow }) =>
              row.enum?.length ? (
                <span class={mutedClass}>{row.enum.map((item) => String(item)).join(' / ')}</span>
              ) : (
                <span class={mutedClass}>—</span>
              ),
            flags: ({ row }: { row: PropRow }) => (
              <div class="flex flex-wrap gap-1">
                {row.binding ? (
                  <ElTag size="small" type="primary">
                    绑定数据源字段
                  </ElTag>
                ) : null}
                {row.opaque ? (
                  <ElTag size="small" type="warning">
                    不可静态校验
                  </ElTag>
                ) : null}
                {!row.binding && !row.opaque ? <span class={mutedClass}>—</span> : null}
              </div>
            ),
          }}
        </DetailGridPanel>
      </div>
    );
  },
});
