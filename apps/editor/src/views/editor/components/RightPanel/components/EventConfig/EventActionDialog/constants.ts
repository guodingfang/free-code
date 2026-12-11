export const ACTION_TYPES = [
  { value: 'callApi', label: '调用接口' },
  { value: 'refresh', label: '刷新接口' },
  { value: 'message', label: '消息提示' },
  { value: 'resetVariable', label: '重置变量' },
  { value: 'setVariable', label: '设置变量' },
  { value: 'download', label: '导出文件' },
];

export const MSG_TYPES = ['success', 'info', 'error', 'warning'];

/** 重置变量的选择器配置：多选树，只选已有变量/属性路径，不在这里新建变量 */
export const variableSchemaItem = {
  value: 'variablePaths',
  label: '变量',
  name: ['variablePaths'],
  props: {
    valueMode: 'name',
    allowCreate: false,
    multiple: true,
    placeholder: '选择变量或对象属性（可多选）',
  },
} as any;

/** 设置变量的选择器配置：只选一个已有变量/属性路径 */
export const setVariableSchemaItem = {
  value: 'variablePath',
  label: '变量',
  name: ['variablePath'],
  props: {
    valueMode: 'name',
    allowCreate: false,
    multiple: false,
    placeholder: '选择变量或对象属性',
  },
} as any;
