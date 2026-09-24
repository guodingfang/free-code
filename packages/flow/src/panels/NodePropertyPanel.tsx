import { defineComponent, watch, ref } from 'vue';
import { ElForm, ElFormItem, ElInput, ElSelect, ElOption, ElDivider } from 'element-plus';
import { css } from '@emotion/css';
import { CodeEditor } from '@free-code/ui/src/CodeEditor';
import { RenderIcon } from '@free-code/icons';
import type { FlowNode } from '../types';
import { ACTION_TYPE_LABELS } from '../types';

const panel = css({
  width: '300px',
  flexShrink: '0',
  padding: '16px',
  borderLeft: '1px solid var(--el-border-color-lighter)',
  background: 'var(--el-bg-color)',
  overflowY: 'auto',
  fontSize: '13px',
  color: 'var(--el-text-color-primary)',
});
const title = css({
  fontSize: '15px',
  fontWeight: 600,
  marginBottom: '16px',
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
});
const emptyHint = css({
  color: 'var(--el-text-color-secondary)',
  fontSize: '13px',
  textAlign: 'center',
  marginTop: '60px',
});

export default defineComponent({
  name: 'NodePropertyPanel',
  props: {
    node: { type: Object as () => FlowNode | null, default: null },
  },
  emits: ['update'],
  setup(props, { emit }) {
    const localConfig = ref<Record<string, any>>({});

    watch(
      () => props.node?.id,
      () => {
        localConfig.value = props.node?.data?.config ? { ...props.node.data.config } : {};
      },
      { immediate: true },
    );

    const updateField = (key: string, value: any) => {
      localConfig.value[key] = value;
      emit('update', { ...localConfig.value });
    };

    return () => {
      if (!props.node) {
        return (
          <div class={panel}>
            <div class={emptyHint}>点击节点查看属性</div>
          </div>
        );
      }

      const data = props.node.data;
      if (!data) {
        return (
          <div class={panel}>
            <div class={emptyHint}>节点数据为空</div>
          </div>
        );
      }

      return (
        <div class={panel}>
          <div class={title}>
            {typeof data.icon === 'string' && data.icon ? (
              <span style={{ display: 'inline-flex' }}>
                <RenderIcon icon={data.icon} size={16} />
              </span>
            ) : null}
            <span>{String(data.label ?? '')}</span>
          </div>

          {/* Trigger 节点 */}
          {data.nodeType === 'trigger' && (
            <ElForm labelPosition="top">
              <ElFormItem label="事件名称">
                <ElInput modelValue={localConfig.value.eventName} disabled />
              </ElFormItem>
              <ElFormItem label="显示名称">
                <ElInput
                  modelValue={localConfig.value.nickName}
                  onUpdate:modelValue={(value: string) => updateField('nickName', value)}
                />
              </ElFormItem>
            </ElForm>
          )}

          {/* Action 节点 */}
          {data.nodeType === 'action' && (
            <ElForm labelPosition="top">
              <ElFormItem label="动作类型">
                <ElSelect
                  modelValue={localConfig.value.type}
                  onUpdate:modelValue={(value: string) => updateField('type', value)}
                >
                  {Object.entries(ACTION_TYPE_LABELS).map(([value, label]) => (
                    <ElOption key={value} value={value} label={label} />
                  ))}
                </ElSelect>
              </ElFormItem>
              {localConfig.value.type === 'callApi' && (
                <ElFormItem label="数据源 ID">
                  <ElInput
                    modelValue={localConfig.value.params?.apiId}
                    onUpdate:modelValue={(value: string) =>
                      updateField('params', { ...localConfig.value.params, apiId: value })
                    }
                  />
                </ElFormItem>
              )}
              {localConfig.value.type === 'message' && (
                <ElFormItem label="消息内容">
                  <ElInput
                    modelValue={localConfig.value.params?.content}
                    onUpdate:modelValue={(value: string) =>
                      updateField('params', { ...localConfig.value.params, content: value })
                    }
                  />
                </ElFormItem>
              )}
              {localConfig.value.type === 'navigate' && (
                <ElFormItem label="跳转路径">
                  <ElInput
                    modelValue={localConfig.value.params?.url}
                    onUpdate:modelValue={(value: string) =>
                      updateField('params', { ...localConfig.value.params, url: value })
                    }
                  />
                </ElFormItem>
              )}
              <ElDivider />
              <ElFormItem label="参数 JSON">
                <CodeEditor
                  height="180px"
                  modelValue={JSON.stringify(localConfig.value.params ?? {}, null, 2)}
                  onUpdate:modelValue={(value: string) => {
                    try {
                      updateField('params', JSON.parse(value));
                    } catch {
                      /* 非法 JSON 暂不提交（编辑中途保持现状，可点右下角展开弹窗整段编辑） */
                    }
                  }}
                />
              </ElFormItem>
            </ElForm>
          )}

          {/* DataSource 节点 */}
          {data.nodeType === 'dataSource' && (
            <ElForm labelPosition="top">
              <ElFormItem label="数据源类型">
                <ElInput modelValue={localConfig.value.sourceType} disabled />
              </ElFormItem>
              <ElFormItem label="API ID">
                <ElInput modelValue={localConfig.value.apiId} disabled />
              </ElFormItem>
              {localConfig.value.sourceUrl && (
                <ElFormItem label="请求地址">
                  <ElInput modelValue={localConfig.value.sourceUrl} disabled />
                </ElFormItem>
              )}
            </ElForm>
          )}

          {/* Transform 节点 */}
          {data.nodeType === 'transform' && (
            <ElForm labelPosition="top">
              <ElFormItem label="转换类型">
                <ElSelect
                  modelValue={localConfig.value.transformType}
                  onUpdate:modelValue={(value: string) => updateField('transformType', value)}
                >
                  <ElOption value="mapping" label="字段映射" />
                  <ElOption value="filter" label="数据过滤" />
                  <ElOption value="format" label="格式化" />
                  <ElOption value="script" label="自定义脚本" />
                </ElSelect>
              </ElFormItem>
            </ElForm>
          )}

          {/* Component 节点 */}
          {data.nodeType === 'component' && (
            <ElForm labelPosition="top">
              <ElFormItem label="组件类型">
                <ElInput modelValue={data.label} disabled />
              </ElFormItem>
              {localConfig.value.propName && (
                <ElFormItem label="绑定属性">
                  <ElInput modelValue={localConfig.value.propName} disabled />
                </ElFormItem>
              )}
            </ElForm>
          )}
        </div>
      );
    };
  },
});
