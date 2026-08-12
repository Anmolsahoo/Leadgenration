import { Schema, model } from 'mongoose';

const subscriptionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, required: true, default: 'FREE', maxlength: 50 },
    status: {
      type: String,
      required: true,
      enum: ['ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'],
      default: 'ACTIVE',
    },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

subscriptionSchema.index({ userId: 1 }, { unique: true });
subscriptionSchema.index({ status: 1, periodEnd: 1 });

export const SubscriptionModel = model('Subscription', subscriptionSchema);
