import { describe, expect, it } from 'vitest';
import {
  isKnowledgeImageFile,
  knowledgeFileExtension,
  validateKnowledgeUploadFile,
} from '../../apps/admin/src/views/knowledge/documents/uploadFile';

describe('knowledgeFileExtension', () => {
  it('取最后一段并小写', () => {
    expect(knowledgeFileExtension('扫描件.PDF')).toBe('pdf');
    expect(knowledgeFileExtension('a.b.png')).toBe('png');
  });

  it('没有扩展名返回空串', () => {
    expect(knowledgeFileExtension('README')).toBe('');
    expect(knowledgeFileExtension('.gitignore')).toBe('gitignore');
  });
});

describe('isKnowledgeImageFile', () => {
  it('识别后端支持的全部图片扩展名', () => {
    for (const name of ['a.png', 'a.jpg', 'a.jpeg', 'a.bmp', 'a.tiff', 'a.tif', 'A.PNG']) {
      expect(isKnowledgeImageFile(name), name).toBe(true);
    }
  });

  it('文档与未知格式不算图片', () => {
    for (const name of ['a.pdf', 'a.docx', 'a.md', 'a.txt', 'a.gif', 'a.webp']) {
      expect(isKnowledgeImageFile(name), name).toBe(false);
    }
  });
});

describe('validateKnowledgeUploadFile', () => {
  it('图片扩展名现在能通过（OCR 入库）', () => {
    expect(validateKnowledgeUploadFile({ name: 'screenshot.png', size: 1024 })).toBeNull();
    expect(validateKnowledgeUploadFile({ name: 'scan.tif', size: 1024 })).toBeNull();
  });

  it('原有文档格式不受影响', () => {
    expect(validateKnowledgeUploadFile({ name: 'a.pdf', size: 1024 })).toBeNull();
    expect(validateKnowledgeUploadFile({ name: 'a.docx', size: 1024 })).toBeNull();
  });

  it('.doc 仍单独提示另存为 docx', () => {
    expect(validateKnowledgeUploadFile({ name: 'a.doc', size: 1024 })).toContain('.docx');
  });

  it('走 OCR 不支持的格式（gif / webp）仍然拒绝', () => {
    expect(validateKnowledgeUploadFile({ name: 'a.gif', size: 1024 })).toContain('仅支持');
    expect(validateKnowledgeUploadFile({ name: 'a.webp', size: 1024 })).toContain('仅支持');
  });

  it('图片用 OCR 探测到的 maxImageBytes，而不是文档的 50MB', () => {
    const file = { name: 'a.png', size: 11 * 1024 * 1024 };
    // 没探测结果时按文档上限放行
    expect(validateKnowledgeUploadFile(file)).toBeNull();
    // 探测到 10MB 才拦，并说明具体上限
    const reason = validateKnowledgeUploadFile(file, { maxImageBytes: 10 * 1024 * 1024 });
    expect(reason).toContain('10MB');
  });

  it('文档仍按 50MB 卡，不会被图片上限带偏', () => {
    const reason = validateKnowledgeUploadFile(
      { name: 'a.pdf', size: 11 * 1024 * 1024 },
      { maxImageBytes: 10 * 1024 * 1024 },
    );
    expect(reason).toBeNull();
  });

  it('空文件拒绝', () => {
    expect(validateKnowledgeUploadFile({ name: 'a.png', size: 0 })).toContain('为空');
  });
});
