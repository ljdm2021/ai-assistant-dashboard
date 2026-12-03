import { describe, expect, it } from 'vitest';
import { cn } from './cn';

describe('cn', () => {
  it('合并多个类名', () => {
    expect(cn('a', 'b')).toBe('a b');
  });

  it('falsy 值被过滤（条件渲染常见写法）', () => {
    expect(cn('a', false && 'b', undefined, 'c')).toBe('a c');
  });

  it('tailwind 冲突类保留后者', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4');
  });
});
