import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button } from '@free-code/ui';
import { ElInput } from 'element-plus';
import Delete from '~icons/lucide/trash-2';
import Plus from '~icons/lucide/plus';
import type { HeaderRow } from '@free-code/utils';
import { confirmDelete } from '@/utils/confirm';
import {
  headerEmptyClass,
  headerKeyInputClass,
  headerListClass,
  headerRowClass,
  headerValueInputClass,
} from '../styles';
import Section from './Section';

/** api 类型：请求头增删行 */
export default defineComponent({
  name: 'DataSourceHeaderRowsEditor',
  props: {
    rows: { type: Array as PropType<HeaderRow[]>, required: true },
  },
  setup(props) {
    return () => (
      <Section title="请求头" meta={`${props.rows.length} 项`}>
        {{
          extra: () => (
            <Button
              size="small"
              type="primary"
              plain
              icon={Plus}
              onClick={() => props.rows.push({ key: '', value: '' })}
            >
              添加请求头
            </Button>
          ),
          default: () => (
            <div class={headerListClass}>
              {props.rows.length === 0 ? (
                <div class={headerEmptyClass}>暂无请求头，点击右上角「添加请求头」</div>
              ) : (
                props.rows.map((headerRow, index) => (
                  <div key={index} class={headerRowClass}>
                    <ElInput v-model={headerRow.key} class={headerKeyInputClass} placeholder="Header 名" />
                    <ElInput v-model={headerRow.value} class={headerValueInputClass} placeholder="值" />
                    <Button
                      link
                      type="danger"
                      icon={Delete}
                      onClick={async () => {
                        const targetHeader = props.rows[index];
                        if (!targetHeader) return;
                        const ok = await confirmDelete(
                          `确定删除请求头「${targetHeader.key || `第 ${index + 1} 项`}」吗？`,
                        );
                        if (!ok) return;
                        props.rows.splice(index, 1);
                      }}
                    />
                  </div>
                ))
              )}
            </div>
          ),
        }}
      </Section>
    );
  },
});
