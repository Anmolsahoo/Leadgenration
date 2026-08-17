import { Schema, model } from 'mongoose';

export const searchStatuses = [
  'QUEUED',
  'SEARCHING',
  'PROCESSING',
  'DEDUPLICATING',
  'FILTERING',
  'SCORING',
  'ENRICHING',
  'COMPLETED',
  'PARTIAL',
  'FAILED',
  'CANCELLED',
] as const;

const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coordinates: number[]) => coordinates.length === 2,
        message: 'GeoJSON points require [longitude, latitude].',
      },
    },
  },
  { _id: false },
);

const searchSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    locationName: { type: String, required: true, trim: true, maxlength: 500 },
    locationPlaceId: { type: String, required: true, trim: true },
    locationProvider: {
      type: String,
      required: true,
      enum: ['GOOGLE', 'OPENSTREETMAP'],
      default: 'OPENSTREETMAP',
    },
    center: { type: pointSchema, required: true },
    radiusMeters: { type: Number, required: true, min: 100, max: 10_000 },
    businessType: { type: String, trim: true, maxlength: 120 },
    category: { type: String, trim: true, maxlength: 120, default: 'Other' },
    scale: {
      type: String,
      enum: ['Micro', 'Small', 'Medium', 'Large', 'Enterprise', 'Any Scale', 'Unknown'],
      default: 'Unknown',
    },
    keyword: { type: String, trim: true, maxlength: 200 },
    status: { type: String, required: true, enum: searchStatuses, default: 'QUEUED' },
    placesDiscovered: { type: Number, required: true, min: 0, default: 0 },
    duplicatesRemoved: { type: Number, required: true, min: 0, default: 0 },
    uniquePlaces: { type: Number, required: true, min: 0, default: 0 },
    withinRadius: { type: Number, required: true, min: 0, default: 0 },
    requestCount: { type: Number, required: true, min: 0, default: 0 },
    progressPercent: { type: Number, required: true, min: 0, max: 100, default: 0 },
    progressMessage: { type: String, maxlength: 500 },
    cancelRequestedAt: { type: Date },
    summaryStats: {
      withPhone: { type: Number, default: 0 },
      withWebsite: { type: Number, default: 0 },
      withEmail: { type: Number, default: 0 },
      withFullAddress: { type: Number, default: 0 },
    },
    startedAt: { type: Date },
    completedAt: { type: Date },
    errorCode: { type: String, maxlength: 100 },
  },
  { timestamps: true, versionKey: false },
);

searchSchema.index({ userId: 1 });
searchSchema.index({ createdAt: -1 });
searchSchema.index({ status: 1 });
searchSchema.index({ userId: 1, createdAt: -1 });
searchSchema.index({ center: '2dsphere' });

export const SearchModel = model('Search', searchSchema);
