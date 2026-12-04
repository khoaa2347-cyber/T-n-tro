export type AmbientChapterId =
  | 'cathedral'
  | 'ice'
  | 'fire'
  | 'jungle'
  | 'swamp'
  | 'silent';

export type AmbientSecondaryLayer =
  | 'whispers'
  | 'ice_chime'
  | 'ember_crackle'
  | 'canopy_rustle'
  | 'bog_bubbles'
  | 'shrine_bell';

export interface ChapterAmbientProfile {
  chapterIndex: number;
  id: AmbientChapterId;
  title: string;
  description: string;
  droneFreqs: [number, number];
  droneFilterHz: number;
  droneWave: OscillatorType;
  droneGain: number;
  windBaseHz: number;
  windSweepHz: number;
  windQ: number;
  windGain: number;
  lfoRateHz: number;
  whisperEnabled: boolean;
  secondaryLayer: AmbientSecondaryLayer;
  secondaryIntervalMs: number;
}

export const CHAPTER_AMBIENT_PROFILES: readonly ChapterAmbientProfile[] = [
  {
    chapterIndex: 0,
    id: 'cathedral',
    title: 'Gió Thánh Điện & Tiếng Thì Thầm',
    description: 'Luồng gió lạnh lùa qua mái vòm đổ nát kèm tiếng thì thầm vọng lại trong thánh đường.',
    droneFreqs: [73.42, 110.0],
    droneFilterHz: 190,
    droneWave: 'sawtooth',
    droneGain: 0.042,
    windBaseHz: 320,
    windSweepHz: 190,
    windQ: 2.2,
    windGain: 0.045,
    lfoRateHz: 0.11,
    whisperEnabled: true,
    secondaryLayer: 'whispers',
    secondaryIntervalMs: 3600,
  },
  {
    chapterIndex: 1,
    id: 'ice',
    title: 'Bão Tuyết & Băng Vỡ',
    description: 'Cơn gió bắc rít qua hầm mộ băng giá cùng tiếng tinh thể băng va vào nhau.',
    droneFreqs: [65.41, 98.0],
    droneFilterHz: 165,
    droneWave: 'triangle',
    droneGain: 0.04,
    windBaseHz: 760,
    windSweepHz: 420,
    windQ: 3.1,
    windGain: 0.052,
    lfoRateHz: 0.18,
    whisperEnabled: false,
    secondaryLayer: 'ice_chime',
    secondaryIntervalMs: 3100,
  },
  {
    chapterIndex: 2,
    id: 'fire',
    title: 'Lò Rèn Rực Lửa & Dung Nham',
    description: 'Tiếng gầm trầm của lò rèn khổng lồ hòa cùng tàn lửa nổ tách tách trên đá bazan.',
    droneFreqs: [55.0, 82.41],
    droneFilterHz: 145,
    droneWave: 'sawtooth',
    droneGain: 0.048,
    windBaseHz: 210,
    windSweepHz: 120,
    windQ: 1.2,
    windGain: 0.058,
    lfoRateHz: 0.22,
    whisperEnabled: false,
    secondaryLayer: 'ember_crackle',
    secondaryIntervalMs: 2100,
  },
  {
    chapterIndex: 3,
    id: 'jungle',
    title: 'Rừng Cổ Thụ & Tiếng Lá Xào Xạc',
    description: 'Gió đêm luồn qua tán rừng rậm rạp và âm thanh vọng lại từ thân cổ thụ.',
    droneFreqs: [61.74, 92.5],
    droneFilterHz: 180,
    droneWave: 'triangle',
    droneGain: 0.038,
    windBaseHz: 940,
    windSweepHz: 340,
    windQ: 1.4,
    windGain: 0.046,
    lfoRateHz: 0.25,
    whisperEnabled: false,
    secondaryLayer: 'canopy_rustle',
    secondaryIntervalMs: 2800,
  },
  {
    chapterIndex: 4,
    id: 'swamp',
    title: 'Đầm Lầy Sôi Bọt & Sương Độc',
    description: 'Hơi ẩm nặng nề trên mặt bùn đen cùng bọt khí độc vỡ tung từng nhịp.',
    droneFreqs: [58.27, 87.31],
    droneFilterHz: 135,
    droneWave: 'sawtooth',
    droneGain: 0.044,
    windBaseHz: 260,
    windSweepHz: 95,
    windQ: 1.6,
    windGain: 0.042,
    lfoRateHz: 0.09,
    whisperEnabled: false,
    secondaryLayer: 'bog_bubbles',
    secondaryIntervalMs: 2500,
  },
  {
    chapterIndex: 5,
    id: 'silent',
    title: 'Sương Mù Cổ Tự & Tiếng Chuông Xa',
    description: 'Không gian tĩnh mịch lạnh gáy với làn gió mỏng, lời khấn thì thầm và tiếng chuông đền xa xăm.',
    droneFreqs: [69.3, 103.83],
    droneFilterHz: 155,
    droneWave: 'sine',
    droneGain: 0.036,
    windBaseHz: 460,
    windSweepHz: 210,
    windQ: 2.7,
    windGain: 0.035,
    lfoRateHz: 0.08,
    whisperEnabled: true,
    secondaryLayer: 'shrine_bell',
    secondaryIntervalMs: 4200,
  },
] as const;

export function getChapterAmbientProfile(
  chapterIndex: number,
): ChapterAmbientProfile {
  const safe = Number.isFinite(chapterIndex)
    ? Math.max(0, Math.min(CHAPTER_AMBIENT_PROFILES.length - 1, Math.floor(chapterIndex)))
    : 0;
  return CHAPTER_AMBIENT_PROFILES[safe];
}
