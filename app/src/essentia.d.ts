declare module 'essentia.js/dist/essentia-wasm.es.js' {
  export const EssentiaWASM: unknown;
}

declare module 'essentia.js/dist/essentia.js-core.es.js' {
  interface EssentiaVector {
    delete(): void;
  }
  export default class Essentia {
    constructor(wasm: unknown);
    arrayToVector(array: Float32Array): EssentiaVector;
    vectorToArray(vector: EssentiaVector): Float32Array;
    RhythmExtractor2013(signal: EssentiaVector): { bpm: number; ticks: EssentiaVector };
  }
}
