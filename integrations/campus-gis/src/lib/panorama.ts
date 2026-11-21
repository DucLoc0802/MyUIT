import type { TourScene } from './types/pano';

// Validate untrusted static-host metadata before passing it to WebGL/Marzipano.
export function validTourScenes(value: unknown): value is TourScene[] {
  if (!Array.isArray(value) || !value.length) return false;
  const ids = new Set(value.map((scene) => scene?.id));
  const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  return (
    ids.size === value.length &&
    value.every(
      (scene) =>
        scene &&
        typeof scene.id === 'string' &&
        /^[a-zA-Z0-9_-]+$/.test(scene.id) &&
        typeof scene.name === 'string' &&
        finite(scene.faceSize) &&
        scene.faceSize > 0 &&
        Array.isArray(scene.levels) &&
        scene.levels.length > 0 &&
        scene.levels.every(
          (level: TourScene['levels'][number]) =>
            level &&
            Number.isInteger(level.size) &&
            level.size > 0 &&
            Number.isInteger(level.tileSize) &&
            level.tileSize > 0,
        ) &&
        scene.initialViewParameters &&
        ['yaw', 'pitch', 'fov'].every((key) =>
          finite(scene.initialViewParameters[key]),
        ) &&
        scene.initialViewParameters.fov > 0 &&
        scene.initialViewParameters.fov < Math.PI &&
        Array.isArray(scene.linkHotspots) &&
        scene.linkHotspots.every(
          (link: TourScene['linkHotspots'][number]) =>
            link &&
            ids.has(link.target) &&
            [link.yaw, link.pitch, link.rotation].every(finite),
        ) &&
        Array.isArray(scene.infoHotspots),
    )
  );
}
