import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEPS_PER_DAY, STEPS_PER_YEAR } from './clock.ts';
import { DEFAULT_CONFIG } from './config.ts';
import { causeChain } from './events.ts';
import { die, giveBirth, inheritTraits, isCloseFamily, isInfant } from './family.ts';
import { ageInYears, type Person } from './person.ts';
import { yearlyDeathChance } from './rules/ageing.ts';
import { care } from './rules/care.ts';
import { advance, createWorld, type World } from './world.ts';

/** Una pareja con un bebé recién nacido. */
function familyOfThree() {
  const world = createWorld(6, DEFAULT_CONFIG);
  const mother = world.people.find(({ sex }) => sex === 'female') as Person;
  const father = world.people.find(({ sex }) => sex === 'male') as Person;
  mother.partner = father.id;
  father.partner = mother.id;
  mother.pregnancy = { since: 0, father: father.id, fatherTraits: father.traits, event: 1 };
  giveBirth(world, DEFAULT_CONFIG, mother);
  return { world, mother, father, baby: world.people.at(-1) as Person };
}

test('el embarazo dura 18 días y el parto recuerda su causa', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  const birth = () => world.events.find(({ type }) => type === 'birth');
  while (!birth() && world.step < 10 * STEPS_PER_YEAR) advance(world, DEFAULT_CONFIG, STEPS_PER_DAY);
  const event = birth();
  assert.ok(event);
  const [, pregnancy] = causeChain(world, event.id);
  assert.equal(pregnancy?.type, 'pregnancy');
  assert.equal(event.step - pregnancy.step, 18 * STEPS_PER_DAY);
  assert.deepEqual(event.people.slice(1), pregnancy.people);
});

test('el carácter se hereda en parte', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  const parent = (value: number) => ({ sociability: value, generosity: value, courage: value, temper: value });
  const average = (value: number) => {
    let sum = 0;
    for (let i = 0; i < 500; i++) {
      const { courage } = inheritTraits(world, DEFAULT_CONFIG, parent(value), parent(value));
      assert.ok(courage >= 0 && courage <= 100);
      sum += courage;
    }
    return sum / 500;
  };
  assert.ok(average(90) > average(10) + 40);
});

test('un bebé va en brazos de su madre y come gracias a ella', () => {
  const { world, mother, baby } = familyOfThree();
  baby.hunger = 80;
  mother.hunger = 0;
  mother.cell += 1;
  care.step(world, DEFAULT_CONFIG);
  assert.equal(baby.cell, mother.cell);
  assert.equal(baby.hunger, 0);
  assert.equal(mother.hunger, DEFAULT_CONFIG.childhood.nurseCost);
});

test('si muere la madre lo cuida el padre, y si no, alguien cercano', () => {
  const { world, mother, father, baby } = familyOfThree();
  care.step(world, DEFAULT_CONFIG);
  assert.equal(baby.carer, mother.id);
  die(world, mother, 1);
  assert.equal(father.partner, null);
  care.step(world, DEFAULT_CONFIG);
  assert.equal(baby.carer, father.id);
  die(world, father, 1);
  const neighbour = world.people[0] as Person;
  neighbour.cell = baby.cell;
  care.step(world, DEFAULT_CONFIG);
  assert.ok(baby.carer !== null && baby.carer !== baby.id);
});

test('un bebé sin nadie cerca no sobrevive', () => {
  const { world, baby } = familyOfThree();
  world.people = [baby];
  // Si llegara alguien de fuera, podría acogerlo.
  const alone = { ...DEFAULT_CONFIG, strangers: { ...DEFAULT_CONFIG.strangers, chancePerDay: 0 } };
  advance(world, alone, 12 * STEPS_PER_DAY);
  assert.equal(world.people.length, 0);
});

test('la vejez aumenta la probabilidad de morir', () => {
  assert.equal(yearlyDeathChance(30, DEFAULT_CONFIG), 0);
  assert.ok(yearlyDeathChance(60, DEFAULT_CONFIG) < yearlyDeathChance(75, DEFAULT_CONFIG));
  assert.equal(yearlyDeathChance(95, DEFAULT_CONFIG), 1);
});

test('la población se renueva durante 100 años y los parentescos son correctos', () => {
  const world = createWorld(1, DEFAULT_CONFIG);
  for (let year = 0; year < 100; year++) {
    advance(world, DEFAULT_CONFIG, STEPS_PER_YEAR);
    checkCouples(world);
  }
  assert.ok(world.people.length >= 25, `quedan ${world.people.length}`);
  assert.ok(world.people.every(({ id }) => id > DEFAULT_CONFIG.settlers.count), 'ya no queda nadie del grupo inicial');
  const everyone = new Map([...world.people, ...world.dead].map((person) => [person.id, person]));
  assert.equal(everyone.size, world.nextPersonId - 1);
  for (const child of everyone.values()) {
    if (child.mother === null) continue;
    const mother = everyone.get(child.mother);
    const father = everyone.get(child.father ?? 0);
    assert.ok(mother && father);
    assert.equal(mother.sex, 'female');
    assert.equal(father.sex, 'male');
    assert.ok(!isCloseFamily(mother, father));
    for (const parent of [mother, father]) assert.ok(ageInYears(parent, child.bornAt) >= 18);
    assert.ok(ageInYears(mother, child.bornAt) <= DEFAULT_CONFIG.births.maxAge + 1);
  }
  // En todo el siglo, ninguna pareja ni embarazo de menores, ni parejas con demasiada diferencia de edad.
  for (const { type, people, step } of world.events) {
    if (type !== 'couple' && type !== 'pregnancy') continue;
    const [a, b] = people.map((id) => everyone.get(id));
    assert.ok(a && b);
    assert.ok(ageInYears(a, step) >= 18 && ageInYears(b, step) >= 18);
    if (type === 'couple') assert.ok(Math.abs(a.bornAt - b.bornAt) <= DEFAULT_CONFIG.couples.maxAgeGap * STEPS_PER_YEAR);
  }
});

function checkCouples(world: World): void {
  const living = new Map(world.people.map((person) => [person.id, person]));
  for (const person of world.people) {
    if (person.partner !== null) assert.equal(living.get(person.partner)?.partner, person.id);
    if (person.carer !== null) assert.ok(isInfant(person, world.step - 1, DEFAULT_CONFIG));
  }
}
