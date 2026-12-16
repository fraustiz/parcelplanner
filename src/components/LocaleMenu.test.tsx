// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import LocaleMenu from './LocaleMenu';
import { useEditor } from '@/store/editor';

afterEach(cleanup);
beforeEach(() => useEditor.setState({ locale: 'en' }));

describe('LocaleMenu', () => {
  it('closes on a tap elsewhere, which sends a pointerdown and no mousedown', () => {
    render(<LocaleMenu className="" />);
    fireEvent.click(screen.getByRole('button', { name: 'Change language' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
