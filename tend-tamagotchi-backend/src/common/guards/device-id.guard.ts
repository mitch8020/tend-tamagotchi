import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ALLOW_MISSING_PLAYER_KEY } from '../decorators/allow-missing-player.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { Player, PlayerDocument } from '../../player/schemas/player.schema';

const DEVICE_ID_HEADER = 'x-device-id';
const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type RequestWithPlayer = Request & {
  deviceId?: string;
  player?: PlayerDocument;
};

@Injectable()
export class DeviceIdGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectModel(Player.name)
    private readonly playerModel: Model<Player>,
  ) {}

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithPlayer>();
    const deviceId = request.headers[DEVICE_ID_HEADER];

    if (typeof deviceId !== 'string' || !UUID_V4_PATTERN.test(deviceId)) {
      throw new UnauthorizedException('Valid X-Device-Id header is required');
    }

    request.deviceId = deviceId;

    const allowMissingPlayer = this.reflector.getAllAndOverride<boolean>(
      ALLOW_MISSING_PLAYER_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (allowMissingPlayer) {
      return true;
    }

    const player = await this.playerModel.findById(deviceId).exec();

    if (!player) {
      throw new NotFoundException('Player not found');
    }

    request.player = player;

    void this.playerModel
      .updateOne({ _id: player.id }, { $set: { lastSeenAt: new Date() } })
      .exec()
      .catch(() => undefined);

    return true;
  }
}
