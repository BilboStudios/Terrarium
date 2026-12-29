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

export interface SettlersConfig {
  count: number;
  /** Edades en años, ambas incluidas. */
  minAge: number;
  maxAge: number;
  /** Casillas que ocupa el campamento inicial. */
  campCells: number;
}

export interface Config {
  map: MapConfig;
  bushes: BushConfig;
  settlers: SettlersConfig;
  walking: { cellsPerStep: number };
  /** Solo se sortea entre las acciones que llegan a esta parte de la mejor puntuación, de 0 a 1. */
  decision: { closeToBest: number };
  rest: { score: number; endChance: number };
  stroll: { score: number; courageWeight: number; radius: number };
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
  settlers: {
    count: 50,
    minAge: 16,
    maxAge: 45,
    campCells: 120,
  },
  walking: { cellsPerStep: 1 },
  decision: { closeToBest: 0.7 },
  rest: { score: 22, endChance: 0.1 },
  stroll: { score: 15, courageWeight: 0.15, radius: 10 },
};
