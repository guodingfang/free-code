import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElForm, ElFormItem, ElInput, ElSelect, ElOption } from 'element-plus';
import { CodeEditor } from '@free-code/ui/src/CodeEditor';
import { ACTION_TYPE_LABELS } from '../../../types';
import { formClass } from '../../panelStyles';

/** 按节点类型渲染属性表单（trigger / action / dataSource / transform / component） */
export default defineComponent({
  name: 'NodeField',
  props: {
    nodeType: { type: String, required: true },
    /** 组件节点用：展示节点标签 */
    label: { type: String as PropType<string | null>, default: null },
    config: { type: Object as PropType<Record<string, any>>, required: true },
    onUpdateField: { type: Function as PropType<(key: string, value: any) => void>, required: true },
  },
  setup(props) {
    const updateField = (key: string, value: any) => props.onUpdateField(key, value);

    return () => {
      if (props.nodeType === 'trigger') {
        return (
          <ElForm labelPosition="top" class={formClass}>
            <ElFormItem label="事件名称">
              <ElInput modelValue={props.config.eventName} disabled />
            </ElFormItem>
            <ElFormItem label="显示名称">
              <ElInput
                modelValue={props.config.nickName}
                onUpdate:modelValue={(value: string) => updateField('nickName', value)}
              />
            </ElFormItem>
          </ElForm>
        );
      }

      if (props.nodeType === 'action') {
        return (
          <ElForm labelPosition="top" class={formClass}>
            <ElFormItem label="动作类型">
              <ElSelect
                modelValue={props.config.type}
                onUpdate:modelValue={(value: string) => updateField('type', value)}
              >
                {Object.entries(ACTION_TYPE_LABELS).map(([value, label]) => (
                  <ElOption key={value} value={value} label={label} />
                ))}
              </ElSelect>
            </ElFormItem>
            {(props.config.type === 'callApi' || props.config.type === 'download') && (
              <ElFormItem label="数据源 ID">
                <ElInput
                  modelValue={props.config.params?.apiId}
                  onUpdate:modelValue={(value: string) =>
                    updateField('params', { ...props.config.params, apiId: value })
                  }
                />
              </ElFormItem>
            )}
            {props.config.type === 'message' && (
              <ElFormItem label="消息内容">
                <ElInput
                  modelValue={props.config.params?.content}
                  onUpdate:modelValue={(value: string) =>
                    updateField('params', { ...props.config.params, content: value })
                  }
                />
              </ElFormItem>
            )}
            {props.config.type === 'navigate' && (
              <ElFormItem label="跳转路径">
                <ElInput
                  modelValue={props.config.params?.url}
                  onUpdate:modelValue={(value: string) => updateField('params', { ...props.config.params, url: value })}
                />
              </ElFormItem>
            )}
            <ElFormItem label="参数 JSON">
              <CodeEditor
                height="180px"
                modelValue={JSON.stringify(props.config.params ?? {}, null, 2)}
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
        );
      }

      if (props.nodeType === 'dataSource') {
        return (
          <ElForm labelPosition="top" class={formClass}>
            <ElFormItem label="数据源类型">
              <ElInput modelValue={props.config.sourceType} disabled />
            </ElFormItem>
            <ElFormItem label="API ID">
              <ElInput modelValue={props.config.apiId} disabled />
            </ElFormItem>
            {props.config.sourceUrl && (
              <ElFormItem label="请求地址">
                <ElInput modelValue={props.config.sourceUrl} disabled />
              </ElFormItem>
            )}
          </ElForm>
        );
      }

      if (props.nodeType === 'transform') {
        return (
          <ElForm labelPosition="top" class={formClass}>
            <ElFormItem label="转换类型">
              <ElSelect
                modelValue={props.config.transformType}
                onUpdate:modelValue={(value: string) => updateField('transformType', value)}
              >
                <ElOption value="mapping" label="字段映射" />
                <ElOption value="filter" label="数据过滤" />
                <ElOption value="format" label="格式化" />
                <ElOption value="script" label="自定义脚本" />
              </ElSelect>
            </ElFormItem>
          </ElForm>
        );
      }

      if (props.nodeType === 'component') {
        return (
          <ElForm labelPosition="top" class={formClass}>
            <ElFormItem label="组件类型">
              <ElInput modelValue={props.label} disabled />
            </ElFormItem>
            {props.config.propName && (
              <ElFormItem label="绑定属性">
                <ElInput modelValue={props.config.propName} disabled />
              </ElFormItem>
            )}
          </ElForm>
        );
      }

      return null;
    };
  },
});
