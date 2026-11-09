/** 上传白名单与后端解析器一致；`.doc` 单独提示，因为它比「格式不支持」更需要可操作的下一步。 */
export const KNOWLEDGE_UPLOAD_EXTENSIONS = ['md', 'markdown', 'txt', 'pdf', 'docx'] as const;

export const KNOWLEDGE_UPLOAD_ACCEPT = '.md,.markdown,.txt,.pdf,.docx';

/** 与后端 knowledge.upload.max-file-bytes 默认值一致；网关另有 55MB 兜底 */
export const KNOWLEDGE_UPLOAD_MAX_BYTES = 50 * 1024 * 1024;

export function knowledgeFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex + 1).toLowerCase() : '';
}

/** 返回 null 表示通过；否则是给用户看的拒绝原因 */
export function validateKnowledgeUploadFile(file: { name: string; size: number }): string | null {
  const extension = knowledgeFileExtension(file.name);
  if (extension === 'doc') return '不支持旧版 .doc 文件，请另存为 .docx 后重试';
  if (!(KNOWLEDGE_UPLOAD_EXTENSIONS as readonly string[]).includes(extension)) {
    return `仅支持 ${KNOWLEDGE_UPLOAD_EXTENSIONS.map((item) => `.${item}`).join(' / ')} 格式`;
  }
  if (file.size <= 0) return '文件为空，请重新选择';
  if (file.size > KNOWLEDGE_UPLOAD_MAX_BYTES) return '文件超过上限 50MB，请压缩或拆分后上传';
  return null;
}
