import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { PlayerDocument } from '../../player/schemas/player.schema';

type RequestWithPlayer = Request & {
  player?: PlayerDocument;
};

export const CurrentPlayer = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<RequestWithPlayer>();
    return request.player;
  },
);
