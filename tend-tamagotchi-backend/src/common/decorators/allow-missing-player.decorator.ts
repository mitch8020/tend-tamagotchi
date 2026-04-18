import { SetMetadata } from '@nestjs/common';

export const ALLOW_MISSING_PLAYER_KEY = 'allowMissingPlayer';
export const AllowMissingPlayer = () =>
  SetMetadata(ALLOW_MISSING_PLAYER_KEY, true);
