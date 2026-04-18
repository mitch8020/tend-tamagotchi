import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentPlayer } from '../common/decorators/current-player.decorator';
import type { PlayerDocument } from '../player/schemas/player.schema';
import { AdoptPetDto } from './dto/adopt-pet.dto';
import { PetResponseDto } from './dto/pet-response.dto';
import { PetService } from './pet.service';
import { CARE_ACTIONS, CareAction } from './pet.types';

@Controller('api/pet')
export class PetController {
  constructor(private readonly petService: PetService) {}

  @Post()
  adoptPet(
    @CurrentPlayer() player: PlayerDocument,
    @Body() dto: AdoptPetDto,
  ): Promise<PetResponseDto> {
    return this.petService.adoptPet(player, dto);
  }

  @Get()
  getPet(@CurrentPlayer() player: PlayerDocument): Promise<PetResponseDto> {
    return this.petService.getPet(player);
  }

  @Post('actions/:action')
  applyAction(
    @CurrentPlayer() player: PlayerDocument,
    @Param('action') action: string,
  ): Promise<PetResponseDto> {
    if (!CARE_ACTIONS.includes(action as CareAction)) {
      throw new BadRequestException('Invalid action');
    }

    return this.petService.applyAction(player, action as CareAction);
  }
}
