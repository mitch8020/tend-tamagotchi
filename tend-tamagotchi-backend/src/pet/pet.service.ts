import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ThrottlerException } from '@nestjs/throttler';
import { Model } from 'mongoose';
import { PlayerDocument } from '../player/schemas/player.schema';
import { AdoptPetDto } from './dto/adopt-pet.dto';
import { PetResponseDto } from './dto/pet-response.dto';
import { PetStatsService } from './pet-stats.service';
import { CareAction, PetStatName, PET_STAT_NAMES } from './pet.types';
import { Pet, PetDocument } from './schemas/pet.schema';

@Injectable()
export class PetService {
  constructor(
    @InjectModel(Pet.name)
    private readonly petModel: Model<Pet>,
    private readonly petStatsService: PetStatsService,
  ) {}

  async adoptPet(
    player: PlayerDocument,
    dto: AdoptPetDto,
  ): Promise<PetResponseDto> {
    const existingPet = await this.petModel.findOne({ playerId: player.id }).exec();

    if (existingPet) {
      throw new ConflictException('Player already has a pet');
    }

    const now = new Date();
    const initialStat = { value: 80, lastUpdatedAt: now };

    const pet = await this.petModel.create({
      playerId: player.id,
      name: dto.name.trim(),
      species: dto.species,
      adoptedAt: now,
      stats: {
        hunger: initialStat,
        happiness: initialStat,
        energy: initialStat,
        cleanliness: initialStat,
      },
      actionCooldowns: {
        feed: null,
        play: null,
        clean: null,
        rest: null,
      },
    });

    return this.toPetResponse(pet, pet.stats);
  }

  async getPet(player: PlayerDocument): Promise<PetResponseDto> {
    const pet = await this.requirePet(player.id);
    return this.toPetResponse(
      pet,
      this.petStatsService.computeCurrentStats(pet, new Date()),
    );
  }

  async applyAction(
    player: PlayerDocument,
    action: CareAction,
  ): Promise<PetResponseDto> {
    const pet = await this.requirePet(player.id);
    const now = new Date();

    if (!this.petStatsService.rateLimitOk(pet, action, now, 1000)) {
      throw new ThrottlerException('Give them a second!');
    }

    const { updatedStats } = this.petStatsService.applyAction(pet, action, now);

    for (const statName of PET_STAT_NAMES) {
      pet.stats[statName].value = updatedStats[statName].value;
      pet.stats[statName].lastUpdatedAt = updatedStats[statName].lastUpdatedAt;
    }

    pet.actionCooldowns[action] = now;

    await pet.save();

    return this.toPetResponse(pet, updatedStats);
  }

  private async requirePet(playerId: string): Promise<PetDocument> {
    const pet = await this.petModel.findOne({ playerId }).exec();

    if (!pet) {
      throw new NotFoundException('Pet not found');
    }

    return pet;
  }

  private toPetResponse(
    pet: Pick<PetDocument, '_id' | 'name' | 'species' | 'adoptedAt' | 'stats'>,
    stats: Record<PetStatName, { value: number; lastUpdatedAt: Date }>,
  ): PetResponseDto {
    return {
      id: String(pet._id),
      name: pet.name,
      species: pet.species,
      adoptedAt: pet.adoptedAt.toISOString(),
      stats: {
        hunger: this.toStatResponse(stats.hunger),
        happiness: this.toStatResponse(stats.happiness),
        energy: this.toStatResponse(stats.energy),
        cleanliness: this.toStatResponse(stats.cleanliness),
      },
      mood: this.petStatsService.deriveMood(stats),
    };
  }

  private toStatResponse(stat: { value: number; lastUpdatedAt: Date }) {
    return {
      value: stat.value,
      lastUpdatedAt: stat.lastUpdatedAt.toISOString(),
    };
  }
}
