import { vi } from 'vitest'

export interface DrawCall {
  name: string
  args: unknown[]
}

// A stand-in for a canvas 2D context. Any method call is recorded and does
// nothing; settings like fillStyle are simply stored.
export function fakeContext(calls: DrawCall[] = []): CanvasRenderingContext2D {
  const settings: Record<string | symbol, unknown> = {}
  return new Proxy(settings, {
    get(target, property) {
      if (property in target) return target[property]
      return (...args: unknown[]) => {
        calls.push({ name: String(property), args })
        // Gradients are the only thing the scenes use a return value from
        return { addColorStop() {} }
      }
    },
    set(target, property, value) {
      target[property] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

// jsdom has no canvas: give every <canvas> a fake context that records
// into `calls`
export function stubCanvas(calls: DrawCall[] = []) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => fakeContext(calls) as unknown as RenderingContext,
  )
  return calls
}

// Every number passed to a drawing call, to check none are NaN or infinite
export function numbersIn(calls: DrawCall[]): number[] {
  return calls.flatMap((call) =>
    call.args.filter((arg): arg is number => typeof arg === 'number'),
  )
}
