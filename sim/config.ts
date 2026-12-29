// Números ajustables de la simulación. Los tiempos van en pasos de 10 minutos.

export interface MapConfig {
  width: number;
  height: number;
  /** Parte del mapa cubierta de agua, de 0 a 1. */
  waterShare: number;
  /** Tamaño de las manchas de terreno, en casillas. */
  featureSize: number;
  /** Zonas con arbustos y cuántos intenta colocar en cada una. */
  thickets: number;
  bushesPerThicket: number;
  thicketRadius: number;
}

export interface BushConfig {
  maxFood: number;
  /** Pasos que tarda en crecer una unidad de comida. */
  stepsPerFood: number;
}

export interface Config {
  map: MapConfig;
  bushes: BushConfig;
}

export const DEFAULT_CONFIG: Config = {
  map: {
    width: 96,
    height: 64,
    waterShare: 0.2,
    featureSize: 16,
    thickets: 24,
    bushesPerThicket: 8,
    thicketRadius: 4,
  },
  bushes: {
    maxFood: 5,
    stepsPerFood: 72,
  },
};
