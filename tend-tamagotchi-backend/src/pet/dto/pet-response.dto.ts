import { Mood, Species } from '../pet.types';

export class PetStatResponseDto {
  value!: number;
  lastUpdatedAt!: string;
}

export class PetResponseDto {
  id!: string;
  name!: string;
  species!: Species;
  adoptedAt!: string;
  stats!: {
    hunger: PetStatResponseDto;
    happiness: PetStatResponseDto;
    energy: PetStatResponseDto;
    cleanliness: PetStatResponseDto;
  };
  mood!: Mood;
}
