export type Foot = 'L' | 'R';
export type KickType = 'shot' | 'pass' | 'lob';
/** Động tác qua người: lách ngang, xoay compa, kéo bóng quay lại, đẩy bóng dài, vờ sút. */
export type TrickId = 'step' | 'roul' | 'drag' | 'knock' | 'fake';
export interface Trick { id: TrickId; t: number; dur: number; /** Hướng lách trong hệ trục sân. */ ux: number; uz: number; side: 1 | -1; win: boolean }

export interface Ball {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Tốc độ xoáy (rad/giây) quanh ba trục thế giới. */
  sx: number; sy: number; sz: number;
  /** Cầu thủ đang giữ bóng, -1 là bóng tự do. */
  owner: number;
  /** Đang nằm trong lưới (đã vào từ mặt trước khung thành). */
  inNet: boolean;
  /** Độ sâu lưới đang bị bóng đẩy, để phần hình vẽ lưới phồng. */
  netPush: number;
  /** Bóng còn tính bàn thắng hay không (đã có kết quả thì thôi). */
  live: boolean;
}

export interface KickAction {
  type: KickType;
  power: number;
  foot: Foot;
  /** Thời điểm chân chạm bóng, tính từ lúc bắt đầu động tác. */
  contact: number;
  done: boolean;
  aimX: number; aimY: number; aimZ: number;
  onGoal: boolean;
  perfect: boolean;
  /** Hướng thân người xoay về khi sút. */
  dir: number;
  /** Trong trận: tốc độ, độ xoáy và góc bốc tối đa định sẵn thay cho công thức sân tập. */
  speed?: number; curl?: number; arc?: number; top?: number; /** Bắn vòng lên trời rồi rơi xuống thay vì đi thẳng. */ high?: boolean;
}

export interface Player {
  id: number;
  team: 0 | 1;
  x: number; z: number;
  heading: number;
  speed: number;
  turn: number;
  accel: number;
  /** Pha sải chân 0..1; chân trái chạm đất ở 0, chân phải ở 0,5. */
  phase: number;
  foot: Foot;
  act: 'move' | 'kick';
  actT: number;
  kick: KickAction | null;
  /** Thời gian chưa được chạm bóng lại sau khi sút. */
  lockout: number;
  /** Thời gian kể từ lần khống chế bóng gần nhất, phục vụ hoạt cảnh. */
  trapT: number;
  /** Động tác qua người đang làm và thời gian chờ trước khi làm tiếp. */
  trick: Trick | null; trickWait: number;
  /** Bộ nhớ của AI chạy mẫu. */
  aiX: number; aiZ: number; aiIdle: boolean; aiLag: number;
}

export interface Input {
  /** Hướng cần điều khiển trong hệ trục sân, độ dài 0..1. */
  mx: number; mz: number;
  sprint: boolean;
  shoot: boolean;
  pass: boolean;
  /** Nút thứ ba và thứ tư khi có bóng: chọc khe, chuyền bổng. */
  through?: boolean; lob?: boolean;
  /** Đổi kiểu trong lúc giữ nút: mod là bổng (lốp, chọc khe bổng, bật tường), curl là cứa lòng hoặc rê sát chân. */
  mod?: boolean; curl?: boolean;
  /** Khi mất bóng: xoạc, đổi người, gọi đồng đội áp sát, gọi thủ môn lao ra. */
  slide?: boolean; swap?: boolean; call?: boolean; keeper?: boolean;
  /** Vuốt hoặc hất cần phải: hướng trong hệ trục sân, và số thứ tự; số đổi nghĩa là vừa có cú vuốt mới. */
  fx?: number; fz?: number; fn?: number;
  /** Bố cục hai nút: giữ CHUYỀN lâu thì thành chuyền bổng. */
  two?: boolean;
}

export interface Target { goal: 1 | -1; y: number; z: number; r: number; hit: boolean; t: number }

export type SimEvent =
  | { type: 'touch'; foot: Foot; hard: number }
  | { type: 'trap'; hard: number; high: boolean }
  | { type: 'kick'; kick: KickAction; speed: number }
  | { type: 'whiff' }
  | { type: 'bounce'; hard: number; x: number; z: number }
  | { type: 'post'; hard: number; x: number; y: number; z: number }
  | { type: 'net'; hard: number; side: 1 | -1 }
  | { type: 'board'; hard: number }
  | { type: 'keeper'; hard: number; side: 1 | -1 }
  | { type: 'goal'; side: 1 | -1; y: number; z: number; speed: number }
  | { type: 'target'; index: number; all: boolean }
  | { type: 'miss' }
  | { type: 'splash'; x: number; z: number }
  | { type: 'newball' }
  | { type: 'trick'; id: TrickId };
