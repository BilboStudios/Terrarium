/** Encuadre: qué punto del mundo se ve en el centro y a qué escala, en píxeles de pantalla por píxel del mundo. */
export interface Camera {
  x: number;
  y: number;
  scale: number;
}

export interface Size {
  width: number;
  height: number;
}

const MAX_SCALE = 8;

/** Ajusta el encuadre para que nunca se vea nada fuera del mapa. */
export function clampCamera(camera: Camera, view: Size, world: Size): Camera {
  const minScale = Math.max(view.width / world.width, view.height / world.height);
  const scale = Math.min(Math.max(camera.scale, minScale), Math.max(MAX_SCALE, minScale));
  const halfWidth = view.width / scale / 2;
  const halfHeight = view.height / scale / 2;
  return {
    scale,
    x: Math.min(Math.max(camera.x, halfWidth), world.width - halfWidth),
    y: Math.min(Math.max(camera.y, halfHeight), world.height - halfHeight),
  };
}

export function panCamera(camera: Camera, view: Size, world: Size, dx: number, dy: number): Camera {
  return clampCamera({ ...camera, x: camera.x - dx / camera.scale, y: camera.y - dy / camera.scale }, view, world);
}

/** Acerca o aleja manteniendo quieto el punto de la pantalla indicado. */
export function zoomCamera(
  camera: Camera,
  view: Size,
  world: Size,
  factor: number,
  point: { x: number; y: number },
): Camera {
  const { scale } = clampCamera({ ...camera, scale: camera.scale * factor }, view, world);
  const offsetX = point.x - view.width / 2;
  const offsetY = point.y - view.height / 2;
  return clampCamera(
    {
      scale,
      x: camera.x + offsetX / camera.scale - offsetX / scale,
      y: camera.y + offsetY / camera.scale - offsetY / scale,
    },
    view,
    world,
  );
}
