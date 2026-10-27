// 扁平树节点最小结构（NodeDataType 未从包根导出，这里声明一份兼容超集）
export interface VjsNode {
  content: string | number | boolean | null | undefined;
  level: number;
  path: string;
  key?: string;
  index?: number;
  type: string;
}

// 递归按 key 排序
export const sortJson = (value: any): any => {
  if (Array.isArray(value)) return value.map(sortJson);
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((accumulator: Record<string, any>, key: string) => {
        accumulator[key] = sortJson((value as Record<string, any>)[key]);
        return accumulator;
      }, {});
  }
  return value;
};

// 递归格式化 Date 类型值（timeformat 仅作用于 Date 实例，避免误伤普通数字 / 字符串）
export const formatDates = (value: any, format: (time: Date | number | string) => string): any => {
  if (value instanceof Date) return format(value);
  if (Array.isArray(value)) return value.map((item) => formatDates(item, format));
  if (value && typeof value === 'object') {
    return Object.keys(value).reduce((accumulator: Record<string, any>, key: string) => {
      accumulator[key] = formatDates((value as Record<string, any>)[key], format);
      return accumulator;
    }, {});
  }
  return value;
};

// 根据节点 path（形如 root.a.b / root[0]["k"]）从数据中安全取值，不依赖 eval
export const resolveByPath = (root: any, path: string): any => {
  const relativePath = path.replace(/^root/, '');
  if (!relativePath) return root;
  let current: any = root;
  const segment = /\.([\w$]+)|\[(\d+)\]|\["((?:[^"\\]|\\.)*)"\]/g;
  let match: RegExpExecArray | null;
  while ((match = segment.exec(relativePath)) !== null) {
    if (current == null) return undefined;
    current = current[match[1] ?? (match[2] !== undefined ? Number(match[2]) : match[3])];
  }
  return current;
};

// 复制到剪贴板：安全上下文优先用异步 Clipboard API，非安全上下文（如局域网 IP 访问编辑器）
// 或 API 不可用时降级到隐藏 textarea + execCommand，避免 vue-json-pretty 默认复制的静默失败
export const copyText = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 权限被拒 / API 异常等，继续走降级路径
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.setAttribute('readonly', '');
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};
