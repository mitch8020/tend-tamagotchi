import { Injectable } from '@nestjs/common';
import {
  CareAction,
  Mood,
  PetStatName,
  PET_STAT_NAMES,
} from './pet.types';
import { Pet, PetStat } from './schemas/pet.schema';

type PetStatsRecord = Record<PetStatName, PetStat>;
type PetLike = Pick<Pet, 'stats'> &
  Partial<Pick<Pet, 'actionCooldowns'>>;

const clamp = (value: number) => Math.min(100, Math.max(0, value));

const decayRates: Record<PetStatName, number> = {
  hunger: 8,
  happiness: 6,
  energy: 5,
  cleanliness: 4,
};

const actionEffects: Record<CareAction, Partial<Record<PetStatName, number>>> = {
  feed: { hunger: 40 },
  play: { happiness: 35, energy: -15 },
  clean: { cleanliness: 50 },
  rest: { energy: 45, hunger: -10 },
};

@Injectable()
export class PetStatsService {
  computeCurrentStats(pet: PetLike, now: Date): PetStatsRecord {
    return PET_STAT_NAMES.reduce((accumulator, statName) => {
      const source = pet.stats[statName];
      const elapsedMs = Math.max(
        0,
        now.getTime() - new Date(source.lastUpdatedAt).getTime(),
      );
      const elapsedHours = elapsedMs / 3_600_000;
      const currentValue = clamp(source.value - decayRates[statName] * elapsedHours);

      accumulator[statName] = {
        value: Math.round(currentValue),
        lastUpdatedAt: new Date(source.lastUpdatedAt),
      };

      return accumulator;
    }, {} as PetStatsRecord);
  }

  applyAction(pet: PetLike, action: CareAction, now: Date) {
    const currentStats = this.computeCurrentStats(pet, now);
    const updatedStats = { ...currentStats } as PetStatsRecord;
    const appliedDeltas: Partial<Record<PetStatName, number>> = {};

    for (const [statName, delta] of Object.entries(actionEffects[action])) {
      const typedStat = statName as PetStatName;
      const source = currentStats[typedStat];
      updatedStats[typedStat] = {
        value: clamp(source.value + (delta ?? 0)),
        lastUpdatedAt: new Date(now),
      };
      appliedDeltas[typedStat] = delta;
    }

    return {
      updatedStats,
      appliedDeltas,
    };
  }

  deriveMood(stats: PetStatsRecord): Mood {
    if (PET_STAT_NAMES.some((statName) => stats[statName].value === 0)) {
      return 'grumpy';
    }

    const average =
      PET_STAT_NAMES.reduce((sum, statName) => sum + stats[statName].value, 0) /
      PET_STAT_NAMES.length;

    if (average >= 85) {
      return 'ecstatic';
    }

    if (average >= 70) {
      return 'content';
    }

    if (average >= 45) {
      return 'neutral';
    }

    if (average >= 25) {
      return 'grumpy';
    }

    return 'miserable';
  }

  rateLimitOk(pet: PetLike, action: CareAction, now: Date, minGapMs: number) {
    const lastActionAt = pet.actionCooldowns?.[action];

    if (!lastActionAt) {
      return true;
    }

    return now.getTime() - new Date(lastActionAt).getTime() >= minGapMs;
  }
}
