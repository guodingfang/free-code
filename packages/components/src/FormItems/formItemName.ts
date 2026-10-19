import type { SchemaType } from '@free-code/types';
import { FormType } from '@free-code/types';

/** 「字段」属性：以页面变量下拉选择字段名，允许新建（自动写入页面变量） */
export const formItemNameAttr = (): SchemaType => ({
  type: FormType.Function,
  key: 'formItemName',
  rendererName: 'FieldNameSelect',
  name: ['formItem', 'name'],
  label: '字段',
});
