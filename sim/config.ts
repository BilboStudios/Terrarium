// Números ajustables de la simulación. Los tiempos van en pasos de 10 minutos.

import type { Species, SpeciesConfig } from './animals.ts';
import type { Merit } from './nicknames.ts';
import type { TreeConfig } from './trees.ts';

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
  trees: TreeConfig;
  animals: Record<Species, SpeciesConfig>;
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
    /** Pasos con el hambre al máximo tras los que la vida corre peligro, y tras los que se muere. */
    dangerSteps: number;
    starvationSteps: number;
  };
  searchFood: { minHunger: number; distanceWeight: number };
  hunt: {
    minHunger: number;
    hungerWeight: number;
    courageWeight: number;
    distanceWeight: number;
    /** Casillas desde las que se ve a un animal, y a las que se le puede alcanzar. */
    radius: number;
    reach: number;
    catchChance: Record<Species, number>;
    /** Pasos tras los que se abandona la persecución. */
    maxSteps: number;
    /** Cuántos comen de cada uno, y el hambre que quita. */
    portions: Record<Species, number>;
    hungerPerPortion: number;
    shareRadius: number;
    shareMinHunger: number;
  };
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
  gatherWood: {
    score: number;
    maxCarried: number;
    /** Casillas a las que está dispuesto a ir y lo que le quita las ganas cada una. */
    radius: number;
    distanceWeight: number;
  };
  fires: {
    /** Hora a partir de la que apetece una hoguera. Dura hasta que acaba la noche. */
    eveningStart: number;
    /** Leña necesaria para encender una y pasos que arde cada rama. */
    minWood: number;
    stepsPerWood: number;
    maxFuel: number;
    /** Casillas entre una hoguera y otra. */
    spacing: number;
    /** Casillas a las que tiene que haber alguien para encenderla. */
    companyRadius: number;
    lightScore: number;
    companyWeight: number;
    /** Casillas desde las que se ve una hoguera y se va hacia ella. */
    radius: number;
    /** Casillas alrededor del fuego en las que se sientan. */
    seats: number;
    warmScore: number;
    sociabilityWeight: number;
    /** Ganas de hoguera que quita el hambre. */
    hungerWeight: number;
    endChance: number;
  };
  huts: {
    /** Leña que hace falta para una choza y la mínima que merece la pena llevar. */
    woodNeeded: number;
    minWood: number;
    buildScore: number;
    /** Casillas que se está dispuesto a andar hasta la choza. */
    radius: number;
    /** Casillas en las que se busca sitio, y separación entre puertas. */
    siteRadius: number;
    spacing: number;
    /** Casillas a las que otra choza anima a construir a su lado. */
    neighbourRadius: number;
    /** Ganas de dormir en casa, además del cansancio. */
    homeBonus: number;
    /** Con más hambre que esta no se vuelve a casa: antes hay que cenar. */
    maxHunger: number;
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
  couples: {
    /** Afinidad mínima de los dos para emparejarse. */
    minAffinity: number;
    /** Años de diferencia como mucho al emparejarse. */
    maxAgeGap: number;
    /** Por debajo de esta, cualquiera de los dos rompe. */
    breakAffinity: number;
    /** Afinidad añadida que da el trato entre parejas y entre familiares cercanos. */
    partnerBonus: number;
    familyBonus: number;
  };
  births: {
    pregnancyDays: number;
    /** Probabilidad diaria de embarazo sin nada de hambre. Con hambre baja muy deprisa. */
    chancePerDay: number;
    /** Cuánto se multiplica si la familia tiene choza. */
    homeFactor: number;
    maxAge: number;
    /** Años entre un hijo y el siguiente embarazo. */
    restYears: number;
  };
  childhood: {
    /** Hasta esta edad van en brazos y dependen de quien los cuida. */
    infantYears: number;
    adultAge: number;
    /** Parte del carácter que viene de los padres, de 0 a 1. */
    inherited: number;
    /** Hambre con la que se les da de comer y cuánta le cuesta a quien los cuida. */
    nurseHunger: number;
    nurseCost: number;
    adoptionRadius: number;
  };
  nicknames: {
    /** Personas vivas que pueden tener un mote por el mismo motivo. */
    variants: number;
    /** Cuántas veces hay que hacerlo o vivirlo para ganárselo. En `old`, la edad. */
    needed: Record<Merit, number>;
  };
  strangers: {
    /** Probabilidad diaria de que lleguen si no hubiera nadie. Baja hasta cero al llegar a `crowd` habitantes. */
    chancePerDay: number;
    crowd: number;
    maxGroup: number;
    minAge: number;
    maxAge: number;
    arrivalHour: number;
  };
  /** Los habitantes que pide la gente: uno al día como mucho. */
  guests: {
    /** Con tantos habitantes en el mundo, esperan. */
    crowd: number;
    /** Cuántos pueden vivir a la vez. */
    maxAlive: number;
    minAge: number;
    maxAge: number;
    arrivalHour: number;
  };
  ageing: { startAge: number; maxAge: number };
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
  trees: { groves: 16, treesPerGrove: 9, groveRadius: 4, maxWood: 6, stepsPerWood: 144 },
  animals: {
    rabbit: { groups: 10, perGroup: 3, capacity: 44, birthsPerDay: 0.07, growingDays: 4, spared: 20, fear: 2, alertness: 0.7, roamChance: 0.08 },
    deer: { groups: 3, perGroup: 4, capacity: 20, birthsPerDay: 0.025, growingDays: 12, spared: 9, fear: 4, alertness: 0.75, roamChance: 0.04 },
  },
  settlers: {
    count: 50,
    minAge: 18,
    maxAge: 45,
    campCells: 120,
  },
  walking: { cellsPerStep: 1 },
  decision: { closeToBest: 0.7 },
  needs: { hungerPerStep: 0.6, hungerWhileAsleep: 0.5, tirednessPerStep: 1, dangerSteps: 144, starvationSteps: 432 },
  searchFood: { minHunger: 30, distanceWeight: 0.3 },
  hunt: {
    minHunger: 45,
    hungerWeight: 0.7,
    courageWeight: 0.3,
    distanceWeight: 1,
    radius: 12,
    reach: 1,
    catchChance: { rabbit: 0.25, deer: 0.15 },
    maxSteps: 24,
    portions: { rabbit: 1, deer: 6 },
    hungerPerPortion: 35,
    shareRadius: 6,
    shareMinHunger: 25,
  },
  eat: { minHunger: 15, bonus: 20, hungerPerFood: 30 },
  sleep: {
    nightStart: 21,
    nightEnd: 6,
    minTirednessAtNight: 50,
    minTirednessByDay: 95,
    nightBonus: 20,
    recoveryPerStep: 1.8,
  },
  gatherWood: { score: 22, maxCarried: 4, radius: 20, distanceWeight: 0.3 },
  fires: {
    eveningStart: 19,
    minWood: 2,
    stepsPerWood: 8,
    maxFuel: 60,
    spacing: 9,
    companyRadius: 6,
    lightScore: 45,
    companyWeight: 3,
    radius: 16,
    seats: 2,
    warmScore: 55,
    sociabilityWeight: 0.3,
    hungerWeight: 0.6,
    endChance: 0.15,
  },
  huts: {
    woodNeeded: 24,
    minWood: 2,
    buildScore: 45,
    radius: 30,
    siteRadius: 10,
    spacing: 4,
    neighbourRadius: 30,
    homeBonus: 80,
    maxHunger: 45,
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
  couples: { minAffinity: 25, maxAgeGap: 15, breakAffinity: 0, partnerBonus: 30, familyBonus: 40 },
  births: { pregnancyDays: 18, chancePerDay: 0.042, homeFactor: 1.4, maxAge: 45, restYears: 2 },
  childhood: {
    infantYears: 3,
    adultAge: 18,
    inherited: 0.6,
    nurseHunger: 40,
    nurseCost: 10,
    adoptionRadius: 8,
  },
  nicknames: {
    variants: 3,
    needed: {
      fire: 1,
      roof: 1,
      firstborn: 1,
      bones: 1,
      kids: 4,
      breakups: 2,
      gifts: 3,
      forgiving: 3,
      old: 70,
      fights: 5,
      losses: 5,
      loved: 6,
      hated: 6,
    },
  },
  strangers: { chancePerDay: 0.09, crowd: 80, maxGroup: 3, minAge: 18, maxAge: 40, arrivalHour: 10 },
  guests: { crowd: 100, maxAlive: 20, minAge: 18, maxAge: 25, arrivalHour: 9 },
  ageing: { startAge: 45, maxAge: 95 },
  rest: { score: 22, endChance: 0.1 },
  stroll: { score: 15, courageWeight: 0.15, radius: 10 },
};
