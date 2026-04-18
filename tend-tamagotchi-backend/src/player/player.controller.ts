import { Controller, Headers, Post } from '@nestjs/common';
import { AllowMissingPlayer } from '../common/decorators/allow-missing-player.decorator';
import { BootstrapResponseDto } from './dto/bootstrap-response.dto';
import { PlayerService } from './player.service';

@Controller('api/players')
export class PlayerController {
  constructor(private readonly playerService: PlayerService) {}

  @Post('bootstrap')
  @AllowMissingPlayer()
  bootstrap(
    @Headers('x-device-id') deviceId: string,
  ): Promise<BootstrapResponseDto> {
    return this.playerService.bootstrap(deviceId);
  }
}
