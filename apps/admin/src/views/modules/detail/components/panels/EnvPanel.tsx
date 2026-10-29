import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button } from '@free-code/ui';
import { ElForm, ElFormItem, ElInput, ElInputNumber } from 'element-plus';
import Delete from '~icons/lucide/trash-2';
import Plus from '~icons/lucide/plus';
import type { EnvKey } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';
import type { EnvForm } from '../../types';
import { formBodyClass, headerRowClass } from '../../styles';

/** 环境配置分区：当前环境的接口前缀、Base URL、超时与请求头 */
export default defineComponent({
  name: 'ModuleEnvPanel',
  props: {
    envForm: { type: Object as PropType<Record<EnvKey, EnvForm>>, required: true },
    activeEnv: { type: String as PropType<EnvKey>, required: true },
  },
  setup(props) {
    return () => (
      <div class={formBodyClass}>
        <ElForm labelWidth="110px" class="max-w-180">
          <ElFormItem label="API 前缀">
            <ElInput v-model={props.envForm[props.activeEnv].apiPrefix} placeholder="/api" maxlength={100} />
          </ElFormItem>
          <ElFormItem label="Base URL">
            <ElInput
              v-model={props.envForm[props.activeEnv].baseUrl}
              placeholder="https://api.example.com"
              maxlength={200}
            />
          </ElFormItem>
          <ElFormItem label="超时(ms)">
            <ElInputNumber
              v-model={props.envForm[props.activeEnv].timeout}
              min={0}
              step={1000}
              style={{ width: '240px' }}
            />
          </ElFormItem>
          <ElFormItem label="请求头">
            <div style={{ width: '100%' }}>
              {props.envForm[props.activeEnv].headerRows.map((headerRow, index) => (
                <div key={index} class={headerRowClass}>
                  <ElInput v-model={headerRow.key} placeholder="Header 名" style={{ width: '38%' }} />
                  <ElInput v-model={headerRow.value} placeholder="值" style={{ flex: 1 }} />
                  <Button
                    icon={Delete}
                    text
                    type="danger"
                    onClick={async () => {
                      const targetHeader = props.envForm[props.activeEnv].headerRows[index];
                      if (!targetHeader) return;
                      const ok = await confirmDelete(
                        `确定删除请求头「${targetHeader.key || `第 ${index + 1} 项`}」吗？`,
                      );
                      if (!ok) return;
                      props.envForm[props.activeEnv].headerRows.splice(index, 1);
                    }}
                  />
                </div>
              ))}
              <Button
                size="small"
                plain
                icon={Plus}
                onClick={() => props.envForm[props.activeEnv].headerRows.push({ key: '', value: '' })}
              >
                添加请求头
              </Button>
            </div>
          </ElFormItem>
        </ElForm>
      </div>
    );
  },
});
