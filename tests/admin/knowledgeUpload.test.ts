import { describe, expect, it } from 'vitest';
import {
  KNOWLEDGE_UPLOAD_FORMAT_TEXT,
  KNOWLEDGE_UPLOAD_MAX_BYTES,
  KNOWLEDGE_UPLOAD_SIZE_TEXT,
  knowledgeFileExtension,
  validateKnowledgeUploadFile,
} from '../../apps/admin/src/views/knowledge/documents/uploadFile';

describe('knowledgeFileExtension', () => {
  it('reads the extension case-insensitively', () => {
    expect(knowledgeFileExtension('需求.PDF')).toBe('pdf');
    expect(knowledgeFileExtension('a.b.docx')).toBe('docx');
  });

  it('returns an empty string without a dot', () => {
    expect(knowledgeFileExtension('README')).toBe('');
  });
});

describe('KNOWLEDGE_UPLOAD_FORMAT_TEXT', () => {
  it('lists every accepted format once, with readable names', () => {
    expect(KNOWLEDGE_UPLOAD_FORMAT_TEXT).toBe('Markdown / TXT / PDF / DOCX 与图片（PNG / JPG / BMP / TIFF）');
    expect(KNOWLEDGE_UPLOAD_FORMAT_TEXT.match(/Markdown/g)).toHaveLength(1);
  });

  it('states the size limit in MB', () => {
    expect(KNOWLEDGE_UPLOAD_SIZE_TEXT).toBe('50MB');
  });

  it('is reused by the rejection message so copy cannot drift', () => {
    expect(validateKnowledgeUploadFile({ name: 'a.html', size: 1024 })).toBe(`仅支持 ${KNOWLEDGE_UPLOAD_FORMAT_TEXT}`);
  });
});

describe('validateKnowledgeUploadFile', () => {
  it('accepts the white-listed formats', () => {
    for (const name of ['a.md', 'a.markdown', 'a.txt', 'a.pdf', 'a.docx']) {
      expect(validateKnowledgeUploadFile({ name, size: 1024 })).toBeNull();
    }
  });

  it('rejects legacy .doc with an actionable message', () => {
    expect(validateKnowledgeUploadFile({ name: '需求.doc', size: 1024 })).toContain('另存为 .docx');
  });

  it('rejects other extensions and extension-less names', () => {
    expect(validateKnowledgeUploadFile({ name: 'a.html', size: 1024 })).toContain('仅支持');
    expect(validateKnowledgeUploadFile({ name: 'README', size: 1024 })).toContain('仅支持');
  });

  it('rejects empty and oversized files', () => {
    expect(validateKnowledgeUploadFile({ name: 'a.md', size: 0 })).toContain('文件为空');
    expect(validateKnowledgeUploadFile({ name: 'a.md', size: KNOWLEDGE_UPLOAD_MAX_BYTES + 1 })).toContain('50MB');
    expect(validateKnowledgeUploadFile({ name: 'a.md', size: KNOWLEDGE_UPLOAD_MAX_BYTES })).toBeNull();
  });
});
