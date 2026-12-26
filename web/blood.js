// Calls the Blood code in vampyr.wasm, from a browser or from Node.
const text = new TextEncoder(), read = new TextDecoder();

export class Lab {
  /** @param {WebAssembly.Instance} instance */
  constructor(instance) {
    this.wasm = instance.exports;
    this.wasm.__wasm_call_ctors?.();
  }

  #give(value) {
    const bytes = typeof value === "string" ? text.encode(value) : value;
    const at = this.wasm.blood_alloc(Math.max(bytes.length, 1), 16) >>> 0;
    if (!at) throw new Error("out of memory");
    new Uint8Array(this.wasm.memory.buffer).set(bytes, at);
    return [at, bytes.length];
  }

  /** Calls `name` and returns its HTTP status and output. Numbers pass through; the rest is bytes. */
  call(name, ...args) {
    const given = args.map(a => typeof a === "number" ? [a] : this.#give(a));
    for (let room = 1 << 17; ; ) {
      const out = this.wasm.blood_alloc(room, 16) >>> 0;
      if (!out) throw new Error("out of memory");
      const packed = BigInt.asUintN(64, this.wasm[name](...given.flat(), out, room));
      const status = Number(packed >> 32n), length = Number(packed & 0xffffffffn);
      const bytes = length <= room ? new Uint8Array(this.wasm.memory.buffer, out, length).slice() : null;
      this.wasm.blood_free(out, room);
      if (bytes) {
        for (const [at, n] of given) if (n !== undefined) this.wasm.blood_free(at, Math.max(n, 1));
        return { status, bytes, text: () => read.decode(bytes) };
      }
      room = length;
    }
  }

  isLogin(login) {
    const [at, n] = this.#give(login), ok = this.wasm.check_login(at, n) === 200;
    this.wasm.blood_free(at, Math.max(n, 1));
    return ok;
  }
}

export const today = () => Math.floor(Date.now() / 864e5);

/** Answers in one piece, with a line break after each. */
export function join(parts) {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length + 1, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; all[at++] = 10; }
  return all;
}

/** `work(item)` for every item, `most` at a time. Results are in the order of the items. */
export async function inTurn(items, most, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(most, items.length) }, async () => {
    while (next < items.length) { const i = next++; results[i] = await work(items[i]); }
  }));
  return results;
}
