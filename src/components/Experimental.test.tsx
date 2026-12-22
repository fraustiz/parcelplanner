// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import Experimental from './Experimental';
import { DOOR_TRUCKS_KEY, savedDoorTrucks, useEditor } from '@/store/editor';

afterEach(cleanup);
beforeEach(() => {
  window.localStorage.clear();
  useEditor.setState({ locale: 'en', doorTrucks: false });
});

describe('the experimental options', () => {
  it('leaves the truck doors off until they are ticked, then remembers the choice', () => {
    expect(savedDoorTrucks()).toBe(false);
    const box = render(<Experimental />).getByLabelText('Trucks at the doors') as HTMLInputElement;
    expect(box.checked).toBe(false);

    fireEvent.click(box);
    expect(useEditor.getState().doorTrucks).toBe(true);
    expect(savedDoorTrucks()).toBe(true);

    fireEvent.click(box);
    expect(useEditor.getState().doorTrucks).toBe(false);
    expect(window.localStorage.getItem(DOOR_TRUCKS_KEY)).toBe('off');
  });
});
