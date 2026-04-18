import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BootstrapResponseDto } from './dto/bootstrap-response.dto';
import { Player } from './schemas/player.schema';
import { Pet } from '../pet/schemas/pet.schema';

@Injectable()
export class PlayerService {
  constructor(
    @InjectModel(Player.name)
    private readonly playerModel: Model<Player>,
    @InjectModel(Pet.name)
    private readonly petModel: Model<Pet>,
  ) {}

  async bootstrap(deviceId: string): Promise<BootstrapResponseDto> {
    const now = new Date();
    let player = await this.playerModel.findById(deviceId).exec();

    if (!player) {
      player = await this.playerModel.create({
        _id: deviceId,
        createdAt: now,
        lastSeenAt: now,
      });
    }

    const hasPet = Boolean(
      await this.petModel.exists({
        playerId: deviceId,
      }),
    );

    return {
      id: player.id,
      createdAt: player.createdAt.toISOString(),
      lastSeenAt: player.lastSeenAt.toISOString(),
      hasPet,
    };
  }
}
