import mongoose, { Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import { IUser } from '@/types';

const UserSchema = new Schema<IUser>({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long'],
    select: false // Don't include password in queries by default
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  role: {
    type: String,
    enum: ['admin', 'user'],
    default: 'user'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  },
  // Sessions issued before this instant are rejected (see src/lib/auth/config.ts).
  passwordChangedAt: {
    type: Date,
    default: null
  },
  // Bumped on security-sensitive changes (2FA enabled/switched/disabled).
  // Every session token carries the value it was issued with; a mismatch
  // revokes the session (see src/lib/auth/config.ts).
  sessionVersion: {
    type: Number,
    default: 0
  },
  twoFactor: {
    enabled: { type: Boolean, default: false },
    method: { type: String, enum: ['email', 'totp', null], default: null },
    // AES-256-GCM ciphertext (src/lib/auth/mfa/crypto.ts). Never plaintext.
    totpSecretEnc: { type: String, default: null, select: false },
    // Last accepted TOTP time-step; codes at or before it are rejected (replay).
    totpLastStep: { type: Number, default: null, select: false },
    // HMAC-SHA256 of each recovery code; `usedAt` set on use (single-use).
    recoveryCodes: {
      type: [{ _id: false, hash: { type: String, required: true }, usedAt: { type: Date, default: null } }],
      default: [],
      select: false
    },
    enabledAt: { type: Date, default: null },
    methodChangedAt: { type: Date, default: null },
    recoveryCodesGeneratedAt: { type: Date, default: null }
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      delete (ret as { password?: unknown }).password;
      const tf = (ret as { twoFactor?: Record<string, unknown> }).twoFactor;
      if (tf) {
        delete tf.totpSecretEnc;
        delete tf.totpLastStep;
        delete tf.recoveryCodes;
      }
      return ret;
    }
  }
});

// Index for better query performance
UserSchema.index({ email: 1 });
UserSchema.index({ role: 1 });
UserSchema.index({ isActive: 1 });

// Hash password before saving
UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();

  // Changing the password revokes every existing session. Back-date by 1s:
  // JWT `iat` has second precision, so a login right after the change must
  // not look older than it.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);

  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Compare password method
UserSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error('Password comparison failed');
  }
};

// Update last login
UserSchema.methods.updateLastLogin = async function(): Promise<void> {
  this.lastLogin = new Date();
  await this.save();
};

// Static method to find by email
UserSchema.statics.findByEmail = function(email: string) {
  return this.findOne({ email: email.toLowerCase() });
};

// Static method to find active users
UserSchema.statics.findActiveUsers = function() {
  return this.find({ isActive: true });
};

// Static method to find admins
UserSchema.statics.findAdmins = function() {
  return this.find({ role: 'admin', isActive: true });
};

const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;
