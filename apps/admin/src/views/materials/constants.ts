import type { MaterialType } from '@free-code/types';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { MATERIAL_TYPE_LABELS, MATERIAL_TYPES } from '@free-code/utils';

type TagType = 'primary' | 'success' | 'warning' | 'info' | 'danger';

export const MATERIAL_TYPE_TAG: Record<MaterialType, TagType> = {
  image: 'success',
  icon: 'warning',
  json: 'primary',
  file: 'info',
};

export const MATERIAL_TYPE_OPTIONS = MATERIAL_TYPES.map((type) => ({
  value: type,
  label: MATERIAL_TYPE_LABELS[type],
}));

export const materialColumns: ITableColumn[] = [
  { field: 'name', title: '物料', minWidth: 240, align: 'left', slots: { default: 'name' } },
  { field: 'type', title: '类型', width: 84, slots: { default: 'type' } },
  { field: 'spaceName', title: '空间', width: 140, slots: { default: 'spaceName' } },
  { field: 'tags', title: '标签', minWidth: 150, slots: { default: 'tags' } },
  { field: 'size', title: '大小 / 尺寸', width: 150, slots: { default: 'size' } },
  { field: 'uploaderName', title: '上传人', width: 120, slots: { default: 'uploaderName' } },
  { field: 'createdAt', title: '上传时间', width: 150, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
];
