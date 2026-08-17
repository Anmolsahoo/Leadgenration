import { Schema, model } from 'mongoose';

const searchPlaceSchema = new Schema(
  {
    searchId: { type: Schema.Types.ObjectId, ref: 'Search', required: true },
    provider: {
      type: String,
      required: true,
      enum: ['GOOGLE', 'OPENSTREETMAP'],
      default: 'OPENSTREETMAP',
    },
    providerPlaceId: { type: String, required: true, trim: true },
    distanceMeters: { type: Number, required: true, min: 0 },
    leadScore: { type: Number, required: true, min: 0, max: 100, default: 0 },
    providerSnapshot: { type: Schema.Types.Mixed, required: true },
    providerFetchedAt: { type: Date, required: true },
    providerExpiresAt: { type: Date, required: true },
    detailsFetchedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

searchPlaceSchema.index({ searchId: 1 });
searchPlaceSchema.index({ providerPlaceId: 1 });
searchPlaceSchema.index({ searchId: 1, provider: 1, providerPlaceId: 1 }, { unique: true });
searchPlaceSchema.index({ searchId: 1, provider: 1, detailsFetchedAt: 1 });
searchPlaceSchema.index({ searchId: 1, leadScore: -1, _id: 1 });
searchPlaceSchema.index({ searchId: 1, distanceMeters: 1, _id: 1 });
searchPlaceSchema.index({ searchId: 1, 'providerSnapshot.dataQuality': -1, _id: 1 });
searchPlaceSchema.index({ searchId: 1, 'providerSnapshot.name': 1, _id: 1 });
searchPlaceSchema.index({ searchId: 1, 'providerSnapshot.category': 1 });
searchPlaceSchema.index({ searchId: 1, 'providerSnapshot.type': 1 });
searchPlaceSchema.index({ searchId: 1, 'providerSnapshot.phone': 1 });
searchPlaceSchema.index({ searchId: 1, 'providerSnapshot.website': 1 });
searchPlaceSchema.index({ searchId: 1, 'providerSnapshot.email': 1 });
searchPlaceSchema.index({ providerExpiresAt: 1 });

export const SearchPlaceModel = model('SearchPlace', searchPlaceSchema);
