import type { ApiContract, ContractField } from '@free-code/types';

/** 契约字段树 → `sourcePath` 候选（相对 responseData；数组用 `name[]` / `name[].child`）。 */
export function flattenContractPaths(fields: ContractField[] | undefined, prefix = ''): string[] {
  if (!Array.isArray(fields)) return [];
  const paths: string[] = [];
  for (const field of fields) {
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    if (field.type === 'array') {
      const arrayPath = `${path}[]`;
      paths.push(arrayPath);
      const item = field.items;
      if (item?.type === 'object' && item.properties?.length) {
        paths.push(...flattenContractPaths(item.properties, arrayPath));
      }
    } else if (field.type === 'object') {
      paths.push(path);
      if (field.properties?.length) paths.push(...flattenContractPaths(field.properties, path));
    } else {
      paths.push(path);
    }
  }
  return [...new Set(paths)];
}

export function contractPathsOf(contract: ApiContract | null | undefined): string[] {
  return flattenContractPaths(contract?.responseData);
}

export interface HighlightSegment {
  text: string;
  hit: boolean;
}

/** 后端只给命中词列表，不返回 HTML；这里按词切段，交给模板用 <mark> 渲染。 */
export function splitHighlights(text: string, highlights: string[] | undefined): HighlightSegment[] {
  const terms = (highlights ?? []).map((term) => term.trim()).filter(Boolean);
  if (!terms.length) return [{ text, hit: false }];
  const escaped = terms
    .sort((left, right) => right.length - left.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(${escaped.join('|')})`, 'gi');
  return text
    .split(pattern)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, hit: terms.some((term) => term.toLowerCase() === part.toLowerCase()) }));
}
