import { describe, expect, it, vi } from 'vitest';
import { FileUploader } from '../../packages/request/src/request-client/modules/uploader';

const createClient = () => ({ post: vi.fn().mockResolvedValue({ code: 0 }) }) as any;

describe('FileUploader', () => {
  it('builds FormData with repeated array parts and skips empty values', async () => {
    const client = createClient();
    const uploader = new FileUploader(client);
    const file = new File(['content'], 'a.md', { type: 'text/markdown' });

    await uploader.upload('/knowledge/documents/upload', {
      file,
      title: '文档',
      tags: ['需求', '设计'],
      moduleId: '',
      sensitivity: null,
      docType: undefined,
      priority: 0,
      archived: false,
    });

    const [url, formData, config] = client.post.mock.calls[0];
    expect(url).toBe('/knowledge/documents/upload');
    expect(formData).toBeInstanceOf(FormData);
    expect((formData.get('file') as File).name).toBe('a.md');
    expect(formData.get('title')).toBe('文档');
    expect(formData.getAll('tags')).toEqual(['需求', '设计']);
    expect(formData.has('moduleId')).toBe(false);
    expect(formData.has('sensitivity')).toBe(false);
    expect(formData.has('docType')).toBe(false);
    expect(formData.get('priority')).toBe('0');
    expect(formData.get('archived')).toBe('false');
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
  });

  it('merges caller config and lets caller headers win', async () => {
    const client = createClient();
    const uploader = new FileUploader(client);
    const file = new File(['content'], 'a.md');
    const onUploadProgress = vi.fn();

    await uploader.upload(
      '/upload',
      { file },
      {
        headers: { 'Content-Type': 'multipart/form-data;charset=utf-8', 'X-Trace': 'abc' },
        timeout: 1000,
        onUploadProgress,
      },
    );

    expect(client.post.mock.calls[0][2]).toEqual({
      headers: { 'Content-Type': 'multipart/form-data;charset=utf-8', 'X-Trace': 'abc' },
      timeout: 1000,
      onUploadProgress,
    });
  });

  it('returns the client response untouched', async () => {
    const response = { code: 0, data: { documentId: '1' }, message: 'ok' };
    const client = { post: vi.fn().mockResolvedValue(response) } as any;
    const uploader = new FileUploader(client);

    await expect(uploader.upload('/upload', { file: new File(['x'], 'a.md') })).resolves.toBe(response);
  });
});
