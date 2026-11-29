import Joi from "joi";
import type { TwoFactorMethod } from "@/types";
import type { FactorType } from "@/lib/auth/mfa/verify";

export interface LoginBody {
  email: string;
  password: string;
}
export const loginSchema = Joi.object<LoginBody>({
  email: Joi.string().trim().lowercase().email({ tlds: false }).max(254).required(),
  password: Joi.string().min(1).max(256).required(),
});

export interface CodeBody {
  type: FactorType;
  code: string;
}
export const codeSchema = Joi.object<CodeBody>({
  type: Joi.string().valid("otp", "totp", "recovery").required(),
  // Digits for OTP/TOTP, `XXXXX-XXXXX` for recovery; strict format checks happen per type.
  code: Joi.string().trim().min(6).max(16).pattern(/^[A-Za-z0-9 -]+$/).required(),
});

export interface PlainCodeBody {
  code: string;
}
export const plainCodeSchema = Joi.object<PlainCodeBody>({
  code: Joi.string().trim().pattern(/^\d{6}$/).required(),
});

export interface MethodBody {
  method: TwoFactorMethod;
}
export const methodSchema = Joi.object<MethodBody>({
  method: Joi.string().valid("email", "totp").required(),
});

export interface PasswordBody {
  password: string;
}
export const passwordSchema = Joi.object<PasswordBody>({
  password: Joi.string().min(1).max(256).required(),
});
