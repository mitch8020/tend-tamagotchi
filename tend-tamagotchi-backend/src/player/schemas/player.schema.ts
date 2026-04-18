import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PlayerDocument = HydratedDocument<Player>;

@Schema({
  collection: 'players',
  versionKey: false,
  timestamps: false,
})
export class Player {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: Date, required: true, immutable: true })
  createdAt!: Date;

  @Prop({ type: Date, required: true })
  lastSeenAt!: Date;
}

export const PlayerSchema = SchemaFactory.createForClass(Player);
