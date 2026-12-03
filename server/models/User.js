const mongoose = require('mongoose');

/**
 * One document per browser (the client sends an anonymous userId) —
 * discount claims and first-time-user status live here and survive restarts.
 *
 * The same document can be UPGRADED into a real account (email + bcrypt
 * password) when the visitor signs up, so their 30% claim is never lost.
 */
const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true },
    isNewUser: { type: Boolean, default: true },
    claimedDiscount: { type: Boolean, default: false },
    flightId: { type: String, default: null },
    claimedOn: { type: Date, default: null },

    // ---- account fields (set when the visitor creates an account) ----
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    // sparse: anonymous documents simply don't have an email
    email: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
    phone: { type: String, trim: true },
    password: { type: String, select: false },
    emailVerified: { type: Boolean, default: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password') || !this.password) return next();
  const bcrypt = require('bcryptjs');
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function compare(candidate) {
  const bcrypt = require('bcryptjs');
  return bcrypt.compare(candidate, this.password);
};

userSchema.virtual('fullName').get(function fullName() {
  return `${this.firstName || ''} ${this.lastName || ''}`.trim();
});

userSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  }
});

module.exports = mongoose.model('User', userSchema);
