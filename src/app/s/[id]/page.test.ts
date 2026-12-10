import { describe, it, expect } from 'vitest';
import { generateMetadata } from './page';

describe('a shared plan page', () => {
  it('names the editor as its canonical page, not the home page', async () => {
    // The layout's canonical is `/`, now the home page; a shared plan is the
    // editor, so inheriting it makes Google ignore the hint.
    const meta = await generateMetadata({ params: Promise.resolve({ id: 'not-an-id' }) });

    expect(meta.alternates?.canonical).toBe('/editor');
  });
});
