import { describe, expect, it } from 'vitest';
import { validateAiImageFile } from '../../apps/editor/src/api/modules/aiImageLimits';

const file = (type: string, size = 1024) => ({ type, size, name: `a${type.includes('png') ? '.png' : '.jpg'}` });

describe('validateAiImageFile · AI 参考图前端预校验', () => {
  it('png / jpeg 通过', () => {
    expect(validateAiImageFile(file('image/png'))).toBeNull();
    expect(validateAiImageFile(file('image/jpeg'))).toBeNull();
  });

  it('其它图片格式拒绝：后端只按 png / jpeg 嗅探，改扩展名没用', () => {
    for (const type of ['image/gif', 'image/webp', 'image/bmp', 'image/tiff']) {
      expect(validateAiImageFile(file(type)), type).toContain('PNG / JPEG');
    }
  });

  it('非图片拒绝', () => {
    expect(validateAiImageFile({ type: 'application/pdf', size: 1024, name: 'a.pdf' })).toContain('PNG / JPEG');
  });

  it('超过 4MB 拒绝并说明上限', () => {
    const reason = validateAiImageFile(file('image/png', 4 * 1024 * 1024 + 1));
    expect(reason).toContain('4MB');
  });

  it('正好 4MB 通过（边界）', () => {
    expect(validateAiImageFile(file('image/png', 4 * 1024 * 1024))).toBeNull();
  });

  it('空文件拒绝', () => {
    expect(validateAiImageFile(file('image/png', 0))).toContain('为空');
  });
});
