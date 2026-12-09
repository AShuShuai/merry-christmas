export interface ProjectionResult {
  x: number;
  y: number;
  scale: number;
  z: number;
  /** True camera-space depth (camD - zr) */
  dist: number;
  /** Smooth near-plane depth fade (0 below z=2.5, 0->1 between 2.5 and 5.0, 1 beyond) */
  depthAlpha: number;
  /** False when point is clipped behind or inside near plane (dist < 2.5) */
  visible: boolean;
}

export interface CameraRigOptions {
  camX?: number;
  camY?: number;
  camD?: number;
  roll?: number;
  /** Optional 3D world look-at / pivot position (0, 0, 0 at rest -> pixel-identical to default) */
  targetX?: number;
  targetY?: number;
  targetZ?: number;
}

export const CAM_D = 34;
export const CAM_Y = -1;
export const NEAR_CLIP_Z = 2.5;
export const NEAR_FADE_END_Z = 5.0;

export function createProjector(
  yawAngle: number,
  pitchAngle: number,
  width: number,
  height: number,
  focal: number,
  rig?: CameraRigOptions
): (x: number, y: number, z: number) => ProjectionResult {
  const cy = Math.cos(yawAngle);
  const sy = Math.sin(yawAngle);
  const cp = Math.cos(pitchAngle);
  const sp = Math.sin(pitchAngle);

  const camX = rig?.camX ?? 0;
  const camY = rig?.camY ?? CAM_Y;
  const camD = rig?.camD ?? CAM_D;
  const roll = rig?.roll ?? 0;
  const targetX = rig?.targetX ?? 0;
  const targetY = rig?.targetY ?? 0;
  const targetZ = rig?.targetZ ?? 0;
  const hasRoll = Math.abs(roll) > 1e-5;
  const cr = hasRoll ? Math.cos(roll) : 1;
  const sr = hasRoll ? Math.sin(roll) : 0;

  const halfW = width * 0.5;
  const halfH = height * 0.5;

  return (x, y, z) => {
    const wx = x - targetX;
    const wy = y - targetY;
    const wz = z - targetZ;
    const x1 = wx * cy - wz * sy;
    const z1 = wx * sy + wz * cy;
    const y1 = wy * cp - z1 * sp;
    const zr = wy * sp + z1 * cp;
    const rawDist = camD - zr;
    const visible = rawDist >= NEAR_CLIP_Z;
    const depthAlpha = !visible
      ? 0
      : rawDist >= NEAR_FADE_END_Z
        ? 1
        : (rawDist - NEAR_CLIP_Z) / (NEAR_FADE_END_Z - NEAR_CLIP_Z);
    const dist = Math.max(NEAR_CLIP_Z, rawDist);
    const scale = focal / dist;

    const rx = x1 - camX;
    const ry = y1 - camY;
    const sx = hasRoll ? rx * cr - ry * sr : rx;
    const syRolled = hasRoll ? rx * sr + ry * cr : ry;

    return {
      x: halfW + sx * scale,
      y: halfH - syRolled * scale,
      scale,
      z: zr,
      dist: rawDist,
      depthAlpha,
      visible,
    };
  };
}

/**
 * Projects a 3D coordinate (x, y, z) into 2D screen coordinates with perspective.
 * Supports yaw (angle around Y axis), pitch (tilt around X axis), and optional cinematic camera rig.
 */
export function project(
  x: number,
  y: number,
  z: number,
  yawAngle: number,
  pitchAngle: number,
  width: number,
  height: number,
  focal: number,
  rig?: CameraRigOptions
): ProjectionResult {
  return createProjector(yawAngle, pitchAngle, width, height, focal, rig)(x, y, z);
}
