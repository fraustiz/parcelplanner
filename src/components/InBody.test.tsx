// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import InBody from './InBody';

afterEach(cleanup);

describe('InBody', () => {
  it('keeps a panel shown while the menu that opened it is hidden', () => {
    render(<div data-testid="menu" style={{ display: 'none' }}><InBody><p>panel</p></InBody></div>);
    const panel = screen.getByText('panel');
    expect(screen.getByTestId('menu').contains(panel)).toBe(false);
    expect(panel.parentElement).toBe(document.body);
  });
});
