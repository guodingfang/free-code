import type { MaterialType, SchemaType } from '@free-code/types';
import { isMaterialType } from '@free-code/utils';

/** URL 语义字段的默认物料类型：用于选择器的初始页签，避免为空时从「全部」开始找 */
const MATERIAL_URL_FIELD_TYPES: Record<string, MaterialType> = {
  src: 'image',
  image: 'image',
  backgroundimage: 'image',
  bgimage: 'image',
  imageurl: 'image',
  logo: 'image',
  avatar: 'image',
  cover: 'image',
  poster: 'image',
  icon: 'icon',
  iconurl: 'icon',
  mapurl: 'json',
};

/**
 * 判断属性是否为可替换为物料 URL 的字段。
 * 显式 `item.material` 优先（false 关闭）；否则按字段名自动识别，只对文本输入生效。
 */
export function materialFieldKind(item: SchemaType): MaterialType | 'any' | null {
  if (item.material === false) return null;
  if (item.material === 'any' || isMaterialType(item.material)) return item.material;
  if (item.type !== 'Input') return null;
  const name = Array.isArray(item.name) ? item.name[item.name.length - 1] : item.name;
  return MATERIAL_URL_FIELD_TYPES[String(name ?? '').toLowerCase()] ?? null;
}
