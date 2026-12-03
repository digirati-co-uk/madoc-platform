export function sameSettingValue(value: unknown, other: unknown) {
  return JSON.stringify(value) === JSON.stringify(other);
}

/** A stored copy of the site value is kept visible without counting as a different project value. */
export function settingInheritance(stored: boolean, value: unknown, inherited: unknown, locked: boolean) {
  return { stored, overridden: stored && !sameSettingValue(value, inherited), inherited, locked };
}
