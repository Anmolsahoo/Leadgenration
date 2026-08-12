import { Schema, model } from 'mongoose';

const creditTransactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true, enum: ['CREDIT', 'DEBIT'] },
    amount: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, maxlength: 200 },
    referenceId: { type: String, maxlength: 200 },
  },
  { timestamps: true, versionKey: false },
);

creditTransactionSchema.index({ userId: 1, createdAt: -1 });
creditTransactionSchema.index({ referenceId: 1 }, { sparse: true });

export const CreditTransactionModel = model('CreditTransaction', creditTransactionSchema);
