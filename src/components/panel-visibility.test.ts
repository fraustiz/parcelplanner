import { describe, it, expect } from 'vitest';
import { panelVisibility } from './panel-visibility';

describe('panelVisibility', () => {
  it.each([
    [false, false, 'hidden'],
    [true, false, 'hidden desktop:flex'],
    [false, true, 'hidden phone:flex'],
    [true, true, 'flex'],
  ])('desktop %s, phone %s gives %s', (desktop, phone, classes) => {
    expect(panelVisibility(desktop, phone)).toBe(classes);
  });
});
