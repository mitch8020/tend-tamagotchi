import { Transform } from 'class-transformer';
import { IsIn, IsString, Length } from 'class-validator';
import { SPECIES } from '../pet.types';

export class AdoptPetDto {
  @IsString()
  @Length(1, 20, {
    message: 'Pet name must be 1-20 characters',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  name!: string;

  @IsIn(SPECIES, {
    message: `Species must be one of: ${SPECIES.join(', ')}`,
  })
  species!: (typeof SPECIES)[number];
}
