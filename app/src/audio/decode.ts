/** Sample rate Basic Pitch was trained on. */
export const PITCH_SAMPLE_RATE = 22050;
/** Sample rate Essentia's rhythm extractor expects. */
export const RHYTHM_SAMPLE_RATE = 44100;

async function toMono(buffer: AudioBuffer, sampleRate: number): Promise<Float32Array> {
  const length = Math.ceil(buffer.duration * sampleRate);
  const context = new OfflineAudioContext(1, length, sampleRate);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  const rendered = await context.startRendering();
  return rendered.getChannelData(0);
}

/** Decodes an audio file into mono signals at the sample rates the analysers need. */
export async function decodeAudio(file: Blob): Promise<{ pitchAudio: Float32Array; rhythmAudio: Float32Array }> {
  const context = new AudioContext();
  try {
    const buffer = await context.decodeAudioData(await file.arrayBuffer());
    const [pitchAudio, rhythmAudio] = await Promise.all([
      toMono(buffer, PITCH_SAMPLE_RATE),
      toMono(buffer, RHYTHM_SAMPLE_RATE),
    ]);
    return { pitchAudio, rhythmAudio };
  } finally {
    await context.close();
  }
}
