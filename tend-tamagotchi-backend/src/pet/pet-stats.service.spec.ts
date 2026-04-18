import { PetStatsService } from './pet-stats.service';
import { Pet } from './schemas/pet.schema';

const createPet = (isoDate = '2026-04-17T00:00:00.000Z'): Pick<
  Pet,
  'stats' | 'actionCooldowns'
> => ({
  stats: {
    hunger: { value: 80, lastUpdatedAt: new Date(isoDate) },
    happiness: { value: 80, lastUpdatedAt: new Date(isoDate) },
    energy: { value: 80, lastUpdatedAt: new Date(isoDate) },
    cleanliness: { value: 80, lastUpdatedAt: new Date(isoDate) },
  },
  actionCooldowns: {
    feed: null,
    play: null,
    clean: null,
    rest: null,
  },
});

describe('PetStatsService', () => {
  const service = new PetStatsService();

  it('computes lazy decay using stat-specific rates', () => {
    const pet = createPet();
    const stats = service.computeCurrentStats(
      pet,
      new Date('2026-04-17T02:00:00.000Z'),
    );

    expect(stats.hunger.value).toBe(64);
    expect(stats.happiness.value).toBe(68);
    expect(stats.energy.value).toBe(70);
    expect(stats.cleanliness.value).toBe(72);
  });

  it('floors future timestamps at the stored value', () => {
    const pet = createPet('2026-04-18T00:00:00.000Z');
    const stats = service.computeCurrentStats(
      pet,
      new Date('2026-04-17T00:00:00.000Z'),
    );

    expect(stats.hunger.value).toBe(80);
  });

  it('floors long-idle stats at zero', () => {
    const pet = createPet('2026-03-01T00:00:00.000Z');
    const stats = service.computeCurrentStats(
      pet,
      new Date('2026-04-17T00:00:00.000Z'),
    );

    expect(stats.hunger.value).toBe(0);
    expect(stats.happiness.value).toBe(0);
    expect(stats.energy.value).toBe(0);
    expect(stats.cleanliness.value).toBe(0);
  });

  it('derives ecstatic at the 85 boundary', () => {
    const mood = service.deriveMood({
      hunger: { value: 85, lastUpdatedAt: new Date() },
      happiness: { value: 85, lastUpdatedAt: new Date() },
      energy: { value: 85, lastUpdatedAt: new Date() },
      cleanliness: { value: 85, lastUpdatedAt: new Date() },
    });

    expect(mood).toBe('ecstatic');
  });

  it('floors mood to grumpy when any stat is zero', () => {
    const mood = service.deriveMood({
      hunger: { value: 0, lastUpdatedAt: new Date() },
      happiness: { value: 100, lastUpdatedAt: new Date() },
      energy: { value: 100, lastUpdatedAt: new Date() },
      cleanliness: { value: 100, lastUpdatedAt: new Date() },
    });

    expect(mood).toBe('grumpy');
  });

  it('applies primary and secondary deltas atomically', () => {
    const pet = createPet();
    const { updatedStats, appliedDeltas } = service.applyAction(
      pet,
      'play',
      new Date('2026-04-17T01:00:00.000Z'),
    );

    expect(updatedStats.happiness.value).toBe(100);
    expect(updatedStats.energy.value).toBe(60);
    expect(appliedDeltas).toEqual({
      happiness: 35,
      energy: -15,
    });
  });

  it('enforces the one-second per-action cooldown via primary stat timestamps', () => {
    const pet = createPet('2026-04-17T00:00:00.500Z');
    pet.actionCooldowns.feed = new Date('2026-04-17T00:00:00.500Z');
    const result = service.rateLimitOk(
      pet,
      'feed',
      new Date('2026-04-17T00:00:01.000Z'),
      1000,
    );

    expect(result).toBe(false);
  });
});
