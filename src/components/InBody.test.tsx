// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import InBody from './InBody';
import { fakeLayout } from './fake-layout';

afterEach(cleanup);

describe('InBody', () => {
  it('keeps a panel shown on a phone while the menu that opened it is hidden', () => {
    fakeLayout('phone');
    render(<div data-testid="menu" style={{ display: 'none' }}><InBody><p>panel</p></InBody></div>);
    const panel = screen.getByText('panel');
    expect(screen.getByTestId('menu').contains(panel)).toBe(false);
    expect(panel.parentElement).toBe(document.body);
    fakeLayout(null);
  });
});

describe('InBody by layout', () => {
  afterEach(() => fakeLayout(null));

  it('stays in place on a desktop, keeping the stacking and Tab order of the top bar', () => {
    fakeLayout('desktop');
    render(<div data-testid="bar"><InBody><p>panel</p></InBody></div>);
    expect(screen.getByTestId('bar').contains(screen.getByText('panel'))).toBe(true);
  });
});
