(() => {
  const records = [
    { root: 57, tempo: 92 },
    { root: 55, tempo: 84 },
    { root: 53, tempo: 100 },
    { root: 58, tempo: 76 },
  ];

  let audioContext;
  let currentPlayback;
  let requestId = 0;

  const noteFrequency = (note) => 440 * 2 ** ((note - 69) / 12);

  function tone(context, output, type, frequency, level, startTime) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.value = level;
    oscillator.connect(gain).connect(output);
    oscillator.start(startTime);
    return { oscillator, gain };
  }

  function playChime(context, output, root, now) {
    [19, 24].forEach((interval, index) => {
      const start = now + index * 0.075;
      const { oscillator, gain } = tone(context, output, 'sine', noteFrequency(root + interval), 0, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.09 - index * 0.025, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.95);
      oscillator.stop(start + 1);
    });
  }

  function playBeat(context, output, tempo, startTime) {
    const beat = context.createBuffer(1, Math.round((60 / tempo) * context.sampleRate), context.sampleRate);
    const samples = beat.getChannelData(0);
    const decayLength = Math.min(samples.length, Math.round(0.32 * context.sampleRate));
    let phase = 0;
    for (let index = 0; index < decayLength; index++) {
      const time = index / context.sampleRate;
      const pitch = 46 + 92 * Math.exp(-time * 39);
      phase += (2 * Math.PI * pitch) / context.sampleRate;
      const attack = Math.min(1, 280 * time);
      const release = Math.min(1, (decayLength - index - 1) / (0.01 * context.sampleRate));
      samples[index] = 0.36 * Math.sin(phase) * attack * Math.exp(-time * 17) * release;
    }
    const source = context.createBufferSource();
    source.buffer = beat;
    source.loop = true;
    source.connect(output);
    source.start(startTime);
    return source;
  }

  function startRecord(context, { root, tempo }) {
    const now = context.currentTime;
    const startTime = now + 0.32;
    const output = context.createGain();
    output.gain.value = 0.5;
    output.connect(context.destination);
    playChime(context, output, root, now);

    const swell = context.createGain();
    swell.gain.value = 0.72;
    const fade = context.createGain();
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, startTime + 0.48);
    swell.connect(fade).connect(output);

    const pulse = tone(context, swell.gain, 'sine', tempo / 60, 0.19, startTime);
    const voices = [pulse.oscillator];
    for (const interval of [0, 4, 7]) {
      const frequency = noteFrequency(root + interval);
      voices.push(tone(context, swell, 'triangle', frequency, 0.095, startTime).oscillator);
      voices.push(tone(context, swell, 'sine', frequency * 2.002, 0.023, startTime).oscillator);
    }
    const beat = playBeat(context, output, tempo, startTime);
    voices.push(beat);

    return () => {
      const end = context.currentTime + 0.075;
      output.gain.setValueAtTime(output.gain.value, context.currentTime);
      output.gain.linearRampToValueAtTime(0, end);
      beat.onended = () => output.disconnect();
      voices.forEach((voice) => voice.stop(end));
    };
  }

  function stop() {
    requestId++;
    currentPlayback?.();
    currentPlayback = undefined;
  }

  async function play(index) {
    stop();
    const request = requestId;
    const record = records[index % records.length];
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!record || !AudioContextClass) return false;
    try {
      audioContext ??= new AudioContextClass();
      if (audioContext.state !== 'running') await audioContext.resume();
      if (request !== requestId) return false;
      currentPlayback = startRecord(audioContext, record);
      return true;
    } catch {
      return false;
    }
  }

  window.addEventListener('pagehide', stop);
  window.vinylPlayer = { play, stop };
})();
