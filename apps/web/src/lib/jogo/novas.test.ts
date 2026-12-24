import { describe, expect, it } from 'vitest';
import { chegaram } from './novas.svelte.ts';

describe('cartas que chegaram', () => {
  it('acha a comprada no meio da mão, mesmo repetida', () => {
    expect([...chegaram(['2p', '5c', '9o'], ['2p', '4e', '5c', '9o'])]).toEqual([1]);
    expect([...chegaram(['2p', '5c'], ['2p', '5c', '5c'])]).toEqual([2]);
  });
  it('mão nova, descarte e primeira mão não acendem nada', () => {
    expect(chegaram([], ['2p', '5c']).size).toBe(0);
    expect(chegaram(['2p', '5c'], ['7e', '8e', '9e']).size).toBe(0);
    expect(chegaram(['2p', '5c', '9o'], ['2p', '9o']).size).toBe(0);
  });
});
