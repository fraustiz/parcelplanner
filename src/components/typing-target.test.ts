// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { isTextField } from './typing-target';

const input = (type: string) => {
  const el = document.createElement('input');
  el.type = type;
  return el;
};

describe('isTextField', () => {
  it('is true for a textarea, a text input and a search input', () => {
    expect(isTextField(document.createElement('textarea'))).toBe(true);
    expect(isTextField(input('text'))).toBe(true);
    expect(isTextField(input('search'))).toBe(true);
  });

  it('is true for an element being edited in place', () => {
    const div = document.createElement('div');
    div.contentEditable = 'true';
    expect(isTextField(div)).toBe(true);
  });

  it('is false for a checkbox, a slider and a button', () => {
    expect(isTextField(input('checkbox'))).toBe(false);
    expect(isTextField(input('range'))).toBe(false);
    expect(isTextField(document.createElement('button'))).toBe(false);
    expect(isTextField(input('button'))).toBe(false);
  });

  it('is false for nothing at all', () => {
    expect(isTextField(null)).toBe(false);
    expect(isTextField(window)).toBe(false);
  });
});
