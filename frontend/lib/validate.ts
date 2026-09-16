export const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());
export const isUrl = (v: string) => /^https?:\/\/\S+\.\S+/.test(v.trim());
export const isSlug = (v: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.trim());
export const digitsOnly = (v: string) => v.replace(/\D/g, "");
export const isPhone = (v: string) => /^[+0-9\s()-]+$/.test(v.trim()) && digitsOnly(v).length >= 10;
export const isInn = (v: string) => /^\d{10,12}$/.test(v.trim());
export const isKpp = (v: string) => /^\d{9}$/.test(v.trim());
export const isPosInt = (v: string) => /^\d+$/.test(v.trim()) && Number(v) > 0 && Number(v) <= 10_000_000;