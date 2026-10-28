import { computed, type ComputedRef } from 'vue';
import type { FormSchemaItem } from '@free-code/ui/Form';
import type { ApiSourceType } from '@free-code/types';
import { METHODS, SOURCE_TYPES } from '../constants';
import { isBodyRequestMethod } from '../utils';

export interface ApiSchemasOptions {
  readonly: () => boolean;
  autoLoad: () => boolean;
  sourceType: () => ApiSourceType;
  method: () => string;
  /** 开启「使用 Mock 数据」时不发真实请求：接口地址不再必填 */
  useMock: () => boolean;
}

export interface ApiSchemasApi {
  commonSchema: ComputedRef<FormSchemaItem[]>;
  apiRequestSchema: ComputedRef<FormSchemaItem[]>;
  staticArgsSchema: ComputedRef<FormSchemaItem[]>;
  apiResponseSchema: ComputedRef<FormSchemaItem[]>;
  extraSchema: ComputedRef<FormSchemaItem[]>;
  isBodyMethod: () => boolean;
}

/** 各分段的 FormList 描述（基础信息 / 入参 / 出参 / 非 api 类型的追加字段） */
export function useApiSchemas(options: ApiSchemasOptions): ApiSchemasApi {
  const isBodyMethod = () => isBodyRequestMethod(options.method());

  /** 公共识别字段（始终显示在 Tab 上方，跨类型可见） */
  const commonSchema = computed<FormSchemaItem[]>(() => {
    const isReadonly = options.readonly();
    const items: FormSchemaItem[] = [
      {
        value: 'name',
        label: '数据源名称',
        type: 'input',
        required: true,
        placeholder: '数据源名称',
        props: { disabled: isReadonly },
      },
      {
        value: 'sourceType',
        label: '类型',
        type: 'select',
        required: true,
        options: SOURCE_TYPES,
        props: { disabled: isReadonly },
      },
      {
        value: 'description',
        label: '备注',
        type: 'input',
        placeholder: '备注信息（可选）',
        props: { disabled: isReadonly },
      },
      {
        value: 'autoLoad',
        label: '自动加载',
        type: 'switch',
        options: [
          { value: true, label: '是' },
          { value: false, label: '否' },
        ],
        props: { disabled: isReadonly },
      },
    ];
    // 挂载组件只在开启自动加载时出现：不选 = 页面初始化队列（存量语义），选了 = 等该组件挂载
    if (options.autoLoad()) {
      // 用树选择（见 BasicPanel 的 autoLoadElementId 插槽），保留组件树层级
      items.push({ value: 'autoLoadElementId', label: '挂载组件' });
    }
    return items;
  });

  /** Tab① 入参：请求怎么发（静态基础值单独成段，见 staticArgsSchema） */
  const apiRequestSchema = computed<FormSchemaItem[]>(() => {
    const isReadonly = options.readonly();
    const usingMock = options.useMock();
    return [
      {
        value: 'url',
        label: '接口地址',
        type: 'input',
        required: !usingMock,
        placeholder: usingMock ? '已使用 Mock 数据，可不填真实地址' : '接口地址 url',
        props: { disabled: isReadonly },
      },
      {
        value: 'method',
        label: '请求方式',
        type: 'select',
        options: METHODS.map((method) => ({ value: method, label: method })),
        props: { disabled: isReadonly },
      },
    ];
  });

  /** 静态基础值（原 Query / Body JSON）：作为请求模板，请求参数同名时被覆盖 */
  const staticArgsSchema = computed<FormSchemaItem[]>(() => {
    const items: FormSchemaItem[] = [{ value: 'params', label: 'Query 参数', placeholder: 'URL 查询串（JSON）' }];
    if (isBodyMethod()) items.push({ value: 'body', label: 'Body 请求体', placeholder: '请求体（JSON）' });
    return items;
  });

  /**
   * Tab② 出参：信封字段怎么解析。
   * 「返回数据写入页面变量」是字段级映射（可多条），单独用 VariableWriteEditor 渲染，
   * 不放进 FormList —— 每行有来源 / 变量 / 字段三个下拉，表单控件承载不了。
   */
  const apiResponseSchema = computed<FormSchemaItem[]>(() => {
    const isReadonly = options.readonly();
    return [
      { value: 'resultCode', label: '状态码字段 code', type: 'input', props: { disabled: isReadonly } },
      { value: 'resultCodeValue', label: '成功值 codeValue', type: 'input', props: { disabled: isReadonly } },
      { value: 'resultData', label: '数据字段 data', type: 'input', props: { disabled: isReadonly } },
      { value: 'resultMsg', label: '错误信息字段 msg', type: 'input', props: { disabled: isReadonly } },
    ];
  });

  /** 非 api 类型的追加字段段（static / expression / database） */
  const extraSchema = computed<FormSchemaItem[]>(() => {
    const isReadonly = options.readonly();
    switch (options.sourceType()) {
      case 'static':
        return [{ value: 'data', label: '静态数据', placeholder: '静态数据（JSON）' }];
      case 'expression':
        return [{ value: 'expression', label: '表达式', placeholder: '表达式（如 {{ apis.a.data }}）' }];
      case 'database':
        return [
          {
            value: 'connection',
            label: '数据源连接',
            type: 'input',
            placeholder: '数据源连接名 connection',
            props: { disabled: isReadonly },
          },
          { value: 'sql', label: '查询语句', placeholder: '查询语句 sql' },
        ];
      default:
        return [];
    }
  });

  return { commonSchema, apiRequestSchema, staticArgsSchema, apiResponseSchema, extraSchema, isBodyMethod };
}
