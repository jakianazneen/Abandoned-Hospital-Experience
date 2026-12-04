export type SceneId =
  | "entrance"
  | "patient-ward"
  | "ecg-room"
  | "nurse-corridor"
  | "isolation-room"
  | "operating-theatre";

export type SoundId =
  | "ambience"
  | "wind"
  | "buzz"
  | "drone"
  | "creak"
  | "footstep"
  | "heartbeat"
  | "beep"
  | "flatline"
  | "alarm"
  | "whisper"
  | "scratch"
  | "knock"
  | "bang"
  | "impact"
  | "jumpscare"
  | "riser"
  | "rattle"
  | "lightOn"
  | "flicker"
  | "paper"
  | "whoosh"
  | "breath";

export interface HospitalScene {
  id: SceneId;
  index: number;
  chapter: string;
  title: string;
  location: string;
  background: string;
  ambientSound: SoundId | null;
  description: string;
  /** Scroll length of the scene in viewport heights */
  heightVh: number;
  /** Camera push-in origin in % of the frame */
  focus: { x: number; y: number };
  fadeIn?: boolean;
  fadeOut?: boolean;
}

export interface HorrorEvent {
  id: string;
  scene: SceneId;
  trigger: "scroll" | "click" | "flashlight" | "timer";
  /** For scroll triggers: scene progress threshold 0..1 */
  at?: number;
  sound?: SoundId;
  volume?: number;
  pan?: number;
  once: boolean;
}

export interface PatientRecordData {
  id: string;
  heading: string;
  patientNo: string;
  name: string;
  admitted: string;
  ward: string;
  diagnosis: string;
  status: string;
  notes: string[];
  footnote?: string;
  stamp?: string;
}

export interface PlayOptions {
  volume?: number;
  rate?: number;
  pan?: number;
}
