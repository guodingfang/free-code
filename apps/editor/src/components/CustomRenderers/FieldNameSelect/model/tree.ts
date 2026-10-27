/** 对象变量展开成可选属性路径的最大层数 */
export const MAX_VARIABLE_DEPTH = 4;

export const TYPE_LABEL: Record<string, string> = {
  string: '文本',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};

export const isPlainObject = (value: any): value is Record<string, any> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * 变量树节点：根节点是变量本身，children 是它的对象属性（数组与非对象值不再下钻）。
 * value / label 都取完整点号路径（label 供选中回显与默认过滤，value 是真正落库的值）。
 */
export interface VariableTreeNode {
  value: string;
  label: string;
  path: string[];
  /** 仅根节点：变量类型，用于下拉里标注「对象 / 数字 …」 */
  type?: string;
  children?: VariableTreeNode[];
}

export function buildVariableNode(path: string[], shape: any, depth: number, type?: string): VariableTreeNode {
  const value = path.join('.');
  const node: VariableTreeNode = { value, label: value, path, ...(type ? { type } : {}) };
  if (depth <= 0 || !isPlainObject(shape)) return node;
  const children = Object.keys(shape).map((key) => buildVariableNode([...path, key], shape[key], depth - 1));
  if (children.length) node.children = children;
  return node;
}

export function flattenNodes(nodes: VariableTreeNode[], out: VariableTreeNode[] = []): VariableTreeNode[] {
  nodes.forEach((node) => {
    out.push(node);
    if (node.children?.length) flattenNodes(node.children, out);
  });
  return out;
}
