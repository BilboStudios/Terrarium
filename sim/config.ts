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
  /** El hambre y el cansancio van de 0 a 100. */
  needs: {
    hungerPerStep: number;
    /** Parte del hambre que se acumula al dormir, de 0 a 1. */
    hungerWhileAsleep: number;
    tirednessPerStep: number;
    /** Pasos que se aguanta con el hambre al máximo. */
    starvationSteps: number;
  };
  searchFood: { minHunger: number; distanceWeight: number };
  eat: { minHunger: number; bonus: number; hungerPerFood: number };
  sleep: {
    /** Horas a las que empieza y termina la noche. */
    nightStart: number;
    nightEnd: number;
    minTirednessAtNight: number;
    minTirednessByDay: number;
    nightBonus: number;
    recoveryPerStep: number;
  };
  relations: {
    /** Afinidad a la que empieza y a la que se acaba una amistad. Las enemistades usan las mismas en negativo. */
    bondStart: number;
    bondEnd: number;
    /** Casillas a las que dos personas conviven. */
    nearby: number;
    /** Parte del camino hacia su afinidad natural que recorren en cada hora de trato. */
    familiarity: number;
  };
  dispute: { anger: number };
  shareFood: {
    radius: number;
    minHunger: number;
    maxOwnHunger: number;
    generosityWeight: number;
    affinityWeight: number;
    hungerWeight: number;
    /** Afinidad que gana quien recibe. */
    gratitude: number;
  };
  seekCompany: {
    score: number;
    sociabilityWeight: number;
    affinityWeight: number;
    minAffinity: number;
    radius: number;
    endChance: number;
  };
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
  needs: { hungerPerStep: 0.6, hungerWhileAsleep: 0.5, tirednessPerStep: 1, starvationSteps: 432 },
  searchFood: { minHunger: 30, distanceWeight: 0.3 },
  eat: { minHunger: 15, bonus: 20, hungerPerFood: 30 },
  sleep: {
    nightStart: 21,
    nightEnd: 6,
    minTirednessAtNight: 50,
    minTirednessByDay: 95,
    nightBonus: 20,
    recoveryPerStep: 1.8,
  },
  relations: { bondStart: 60, bondEnd: 35, nearby: 2, familiarity: 0.05 },
  dispute: { anger: 9 },
  shareFood: {
    radius: 3,
    minHunger: 40,
    maxOwnHunger: 50,
    generosityWeight: 0.3,
    affinityWeight: 0.4,
    hungerWeight: 0.2,
    gratitude: 10,
  },
  seekCompany: {
    score: 10,
    sociabilityWeight: 0.2,
    affinityWeight: 0.1,
    minAffinity: -10,
    radius: 12,
    endChance: 0.1,
  },
  rest: { score: 22, endChance: 0.1 },
  stroll: { score: 15, courageWeight: 0.15, radius: 10 },
};
