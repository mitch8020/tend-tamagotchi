import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { CareAction, Species } from '../pet.types';
import { SPECIES } from '../pet.types';

export type PetDocument = HydratedDocument<Pet>;

@Schema({ _id: false, versionKey: false })
export class PetStat {
  @Prop({ type: Number, required: true, min: 0, max: 100 })
  value!: number;

  @Prop({ type: Date, required: true })
  lastUpdatedAt!: Date;
}

export const PetStatSchema = SchemaFactory.createForClass(PetStat);

@Schema({ _id: false, versionKey: false })
export class PetStats {
  @Prop({ type: PetStatSchema, required: true })
  hunger!: PetStat;

  @Prop({ type: PetStatSchema, required: true })
  happiness!: PetStat;

  @Prop({ type: PetStatSchema, required: true })
  energy!: PetStat;

  @Prop({ type: PetStatSchema, required: true })
  cleanliness!: PetStat;
}

export const PetStatsSchema = SchemaFactory.createForClass(PetStats);

@Schema({ _id: false, versionKey: false })
export class PetActionCooldowns {
  @Prop({ type: Date, default: null })
  feed!: Date | null;

  @Prop({ type: Date, default: null })
  play!: Date | null;

  @Prop({ type: Date, default: null })
  clean!: Date | null;

  @Prop({ type: Date, default: null })
  rest!: Date | null;
}

export const PetActionCooldownsSchema =
  SchemaFactory.createForClass(PetActionCooldowns);

@Schema({
  collection: 'pets',
  versionKey: false,
  timestamps: false,
})
export class Pet {
  @Prop({ type: String, required: true, unique: true })
  playerId!: string;

  @Prop({ type: String, required: true, trim: true, minlength: 1, maxlength: 20 })
  name!: string;

  @Prop({ type: String, required: true, enum: SPECIES })
  species!: Species;

  @Prop({ type: Date, required: true, immutable: true })
  adoptedAt!: Date;

  @Prop({ type: PetStatsSchema, required: true })
  stats!: PetStats;

  @Prop({ type: PetActionCooldownsSchema, required: true })
  actionCooldowns!: PetActionCooldowns;
}

export const PetSchema = SchemaFactory.createForClass(Pet);

export type PetActionDeltaMap = Partial<Record<CareAction, number>>;
