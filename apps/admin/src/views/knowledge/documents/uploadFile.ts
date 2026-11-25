/** 上传白名单与后端解析器一致；`.doc` 单独提示，因为它比「格式不支持」更需要可操作的下一步。 */
export const KNOWLEDGE_UPLOAD_EXTENSIONS = ['md', 'markdown', 'txt', 'pdf', 'docx'] as const;

/** 图片走 OCR 入库：只出文字与页标记，布局 / 控件信息全丢，不能当生成页面的素材 */
export const KNOWLEDGE_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'bmp', 'tiff', 'tif'] as const;

export const KNOWLEDGE_UPLOAD_ACCEPT = [
  ...KNOWLEDGE_UPLOAD_EXTENSIONS.map((item) => `.${item}`),
  ...KNOWLEDGE_IMAGE_EXTENSIONS.map((item) => `.${item}`),
].join(',');

/** 与后端 knowledge.upload.max-file-bytes 默认值一致；网关另有 55MB 兜底 */
export const KNOWLEDGE_UPLOAD_MAX_BYTES = 50 * 1024 * 1024;

const EXTENSION_DISPLAY: Record<string, string> = {
  md: 'Markdown',
  markdown: 'Markdown',
  txt: 'TXT',
  pdf: 'PDF',
  docx: 'DOCX',
  png: 'PNG',
  jpg: 'JPG',
  jpeg: 'JPG',
  bmp: 'BMP',
  tiff: 'TIFF',
  tif: 'TIFF',
};

const extensionLabels = (extensions: readonly string[]): string =>
  [...new Set(extensions.map((extension) => EXTENSION_DISPLAY[extension] || extension.toUpperCase()))].join(' / ');

/** 常驻展示的格式清单：与 accept / 校验共用同一份白名单，界面上写的和实际能传的不会走岔 */
export const KNOWLEDGE_UPLOAD_FORMAT_TEXT = `${extensionLabels(KNOWLEDGE_UPLOAD_EXTENSIONS)} 与图片（${extensionLabels(KNOWLEDGE_IMAGE_EXTENSIONS)}）`;

export const KNOWLEDGE_UPLOAD_SIZE_TEXT = `${Math.floor(KNOWLEDGE_UPLOAD_MAX_BYTES / (1024 * 1024))}MB`;

export function knowledgeFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex + 1).toLowerCase() : '';
}

export function isKnowledgeImageFile(fileName: string): boolean {
  return (KNOWLEDGE_IMAGE_EXTENSIONS as readonly string[]).includes(knowledgeFileExtension(fileName));
}

/** 返回 null 表示通过；否则是给用户看的拒绝原因 */
export function validateKnowledgeUploadFile(
  file: { name: string; size: number },
  limits?: { maxImageBytes?: number },
): string | null {
  const extension = knowledgeFileExtension(file.name);
  if (extension === 'doc') return '不支持旧版 .doc 文件，请另存为 .docx 后重试';
  const allowed = [...KNOWLEDGE_UPLOAD_EXTENSIONS, ...KNOWLEDGE_IMAGE_EXTENSIONS] as readonly string[];
  if (!allowed.includes(extension)) {
    return `仅支持 ${KNOWLEDGE_UPLOAD_FORMAT_TEXT}`;
  }
  if (file.size <= 0) return '文件为空，请重新选择';
  // 图片上限比文档小得多（后端按单图 10MB 卡），有探测结果时优先用它，避免传完才被拒
  const maxBytes = isKnowledgeImageFile(file.name)
    ? (limits?.maxImageBytes ?? KNOWLEDGE_UPLOAD_MAX_BYTES)
    : KNOWLEDGE_UPLOAD_MAX_BYTES;
  if (file.size > maxBytes) {
    const text =
      maxBytes >= 1024 * 1024 ? `${Math.floor(maxBytes / 1024 / 1024)}MB` : `${Math.ceil(maxBytes / 1024)}KB`;
    return `文件超过上限 ${text}，请压缩或拆分后上传`;
  }
  return null;
}

/** 扫描件 PDF 也可以指定是否 OCR，但前端无法从文件名判断，交给 ocr=auto 让后端决定 */
export function isKnowledgePdfFile(fileName: string): boolean {
  return knowledgeFileExtension(fileName) === 'pdf';
}
