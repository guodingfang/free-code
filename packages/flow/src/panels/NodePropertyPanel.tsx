import { defineComponent, watch, ref, computed } from 'vue';
import { ElForm, ElFormItem, ElInput, ElSelect, ElOption } from 'element-plus';
import { PanelEmpty } from '@free-code/ui';
import { CodeEditor } from '@free-code/ui/src/CodeEditor';
import type { FlowNode } from '../types';
import { ACTION_TYPE_LABELS } from '../types';
import { FLOW_COLORS } from '../utils/flowColors';
import PanelShell from './PanelShell';
import { formClass, hint } from './panelStyles';

/** 节点类型 → 面板头标记 */
const NODE_TYPE_LABELS: Record<string, string> = {
  trigger: '触发',
  action: '动作',
  dataSource: '数据源',
  transform: '转换',
  component: '组件',
  branch: '分支',
};

const NODE_TYPE_ICONS: Record<string, string> = {
  trigger: 'lucide:zap',
  action: 'lucide:play',
  dataSource: 'lucide:database',
  transform: 'lucide:shuffle',
  component: 'lucide:blocks',
  branch: 'lucide:git-branch',
};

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

    const shell = computed(() => {
      const data: any = props.node?.data;
      const nodeType: string = data?.nodeType || '';
      const icon =
        typeof data?.icon === 'string' && data.icon ? data.icon : NODE_TYPE_ICONS[nodeType] || 'lucide:circle';
      return {
        title: String(data?.label ?? '节点属性'),
        icon,
        accent: (typeof data?.accent === 'string' && data.accent) || FLOW_COLORS.primary,
        typeLabel: NODE_TYPE_LABELS[nodeType] || '',
      };
    });

    return () => {
      if (!props.node) {
        return (
          <PanelShell title="节点属性" icon="lucide:mouse-pointer-click">
            <PanelEmpty
              icon="lucide:mouse-pointer-click"
              title="未选中节点"
              hint="在画布上点击任意节点，查看并编辑它的属性"
            />
          </PanelShell>
        );
      }

      const data = props.node.data;
      if (!data) {
        return (
          <PanelShell title="节点属性" icon="lucide:mouse-pointer-click">
            <PanelEmpty icon="lucide:circle-slash" title="节点数据为空" hint="该节点没有可编辑的数据，重新生成后再试" />
          </PanelShell>
        );
      }

      return (
        <PanelShell
          title={shell.value.title}
          icon={shell.value.icon}
          accent={shell.value.accent}
          typeLabel={shell.value.typeLabel}
        >
          {/* Trigger 节点 */}
          {data.nodeType === 'trigger' && (
            <ElForm labelPosition="top" class={formClass}>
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
            <ElForm labelPosition="top" class={formClass}>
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
            <ElForm labelPosition="top" class={formClass}>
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
            <ElForm labelPosition="top" class={formClass}>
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
            <ElForm labelPosition="top" class={formClass}>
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

          {/* 未知节点类型：给一句说明，避免右侧出现一片空白 */}
          {!['trigger', 'action', 'dataSource', 'transform', 'component'].includes(String(data.nodeType)) ? (
            <div class={hint}>该节点没有可编辑属性。</div>
          ) : null}
        </PanelShell>
      );
    };
  },
});
