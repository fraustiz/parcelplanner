import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Belt, BeltFloor, Branch } from './HomeFloor';

describe('the home page belts, as the server sends them', () => {
  it('are drawn before the page measures them, on the floor grid', () => {
    const floor = new BeltFloor();
    const belt = renderToStaticMarkup(<Belt locale="en" floor={floor} />);
    expect(belt).toContain('background-repeat:repeat-x');
    expect(belt).toContain('background-position:calc(50% - 8px) 0');
    // The smart splitter under the branch, already in its place.
    expect(belt).toContain('left:calc(50% - 48px)');
    expect(renderToStaticMarkup(<Branch locale="en" floor={floor} />)).toContain('background-repeat:repeat-y');
  });
});
