import { describe, expect, it } from 'vitest'
import { viewportInsets } from '@/lib/keyboard-inset'

describe('viewportInsets', () => {
  it('is nothing with no keyboard', () => {
    expect(viewportInsets(812, { height: 812, offsetTop: 0, scale: 1 })).toEqual({ top: 0, bottom: 0 })
  })
  it('is the keyboard’s height once it is up', () => {
    expect(viewportInsets(812, { height: 476, offsetTop: 0, scale: 1 })).toEqual({ top: 0, bottom: 336 })
  })
  it('splits what iOS scrolled off the top from what the keyboard covers', () => {
    expect(viewportInsets(812, { height: 476, offsetTop: 100, scale: 1 })).toEqual({ top: 100, bottom: 236 })
  })
  it('ignores a collapsing browser toolbar and pinch-zoom', () => {
    expect(viewportInsets(812, { height: 760, offsetTop: 0, scale: 1 })).toEqual({ top: 0, bottom: 0 })
    expect(viewportInsets(812, { height: 406, offsetTop: 50, scale: 2 })).toEqual({ top: 0, bottom: 0 })
  })
})
