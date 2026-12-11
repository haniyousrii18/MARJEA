import { describe, expect, it } from 'vitest';
import { authErrorText, daysInMonth, dobIso, dobPartsOf, emptyIntake, intakeStepOf, monthName, passwordStrong, validateIntakeStep, type IntakeState } from '../src/pages/AccessForms.js';
import { translations } from '../src/i18n/translations.js';

const AR = translations.ar.auth;
const EN = translations.en.auth;
const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

describe('account screens speak the page language', () => {
  const codes: Array<[string, number, string | undefined]> = [
    ['AUTH_FAILED', 401, undefined],
    ['INVALID_CREDENTIALS', 400, undefined],
    ['EMAIL_NOT_VERIFIED', 403, undefined],
    ['ACCOUNT_SUSPENDED', 403, undefined],
    ['PATIENT_ONLY_MODE', 403, undefined],
    ['WEAK_PASSWORD', 400, 'password'],
    ['VALIDATION_ERROR', 400, 'email'],
    ['VALIDATION_ERROR', 400, 'fullName'],
    ['VALIDATION_ERROR', 400, 'firstName'],
    ['VALIDATION_ERROR', 400, 'familyName'],
    ['VALIDATION_ERROR', 400, 'phone'],
    ['VALIDATION_ERROR', 400, 'dateOfBirth'],
    ['VALIDATION_ERROR', 400, 'emergencyContactName'],
    ['VALIDATION_ERROR', 400, 'emergencyContactPhone'],
    ['VALIDATION_ERROR', 400, 'bloodType'],
    ['VALIDATION_ERROR', 400, 'heightCm'],
    ['VALIDATION_ERROR', 400, 'weightKg'],
    ['LINK_INVALID', 400, undefined],
    ['GOOGLE_FAILED', 400, undefined],
    ['EMAIL_NOT_CONFIGURED', 503, undefined],
    ['EMAIL_SEND_FAILED', 502, undefined],
    ['RATE_LIMITED', 429, undefined],
    ['SOMETHING_NEW', 500, undefined],
  ];

  it.each(codes)('%s (%i, %s) has Arabic and English wording, never the server English', (code, status, field) => {
    const ar = authErrorText(AR, { status, code, field });
    const en = authErrorText(EN, { status, code, field });
    expect(hasArabic(ar)).toBe(true);
    expect(hasArabic(en)).toBe(false);
    expect(ar).not.toBe(en);
  });

  it('tells a network failure apart', () => {
    expect(authErrorText(EN, { status: 0, code: 'NETWORK' })).toBe(EN.networkError);
    expect(authErrorText(AR, { status: 0, code: 'NETWORK' })).toBe(AR.networkError);
  });

  it('has the same screen strings in both languages, with the {email} slot kept', () => {
    expect(Object.keys(AR.errors).sort()).toEqual(Object.keys(EN.errors).sort());
    for (const key of ['inboxRegister', 'inboxForgot'] as const) {
      expect(AR[key]).toContain('{email}');
      expect(EN[key]).toContain('{email}');
    }
    for (const key of Object.keys(AR) as Array<keyof typeof AR>) {
      if (key === 'errors') continue;
      expect(typeof EN[key], String(key)).toBe('string');
    }
  });

  it('no longer tells people to contact an administrator to reset a password', () => {
    expect(JSON.stringify(translations.en.auth)).not.toMatch(/contact your medical center/i);
    expect(JSON.stringify(translations.ar.auth)).not.toContain('مسؤول مركزك');
  });
});

describe('the password rule needs a symbol now', () => {
  it('accepts a letter, a number and a symbol at 8+ characters', () => {
    expect(passwordStrong('Sup3rSecret1!')).toBe(true);
    expect(passwordStrong('abcdefg1!')).toBe(true);
  });
  it('rejects what the old rule allowed: no symbol, no number, no letter, too short', () => {
    expect(passwordStrong('Sup3rSecret1')).toBe(false);
    expect(passwordStrong('abcdefgh!')).toBe(false);
    expect(passwordStrong('12345678!')).toBe(false);
    expect(passwordStrong('Ab1!')).toBe(false);
  });
  it('the hint on the form says the same in both languages', () => {
    expect(translations.ar.auth.passwordRule).toContain('ورمز');
    expect(translations.en.auth.passwordRule).toContain('symbol');
    expect(translations.ar.auth.errors.weakPassword).toContain('ورمز');
    expect(translations.en.auth.errors.weakPassword).toContain('symbol');
  });
});

describe('date of birth is picked, never typed', () => {
  it('knows the length of every month, leap years included', () => {
    expect(daysInMonth(2023, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2024, 4)).toBe(30);
    expect(daysInMonth(2024, 1)).toBe(31);
  });
  it('names the months in the page language', () => {
    expect(monthName('ar', 1)).toBe('يناير');
    expect(monthName('ar', 12)).toBe('ديسمبر');
    expect(monthName('en', 1)).toBe('January');
    expect(monthName('en', 12)).toBe('December');
  });
  it('round-trips between the three picks and the stored ISO date', () => {
    expect(dobIso({ day: '4', month: '3', year: '1992' })).toBe('1992-03-04');
    expect(dobIso({ day: '', month: '3', year: '1992' })).toBe('');
    expect(dobPartsOf('1992-03-04')).toEqual({ day: '4', month: '3', year: '1992' });
    expect(dobPartsOf(null)).toEqual({ day: '', month: '', year: '' });
  });
});

describe('the form is two steps, each validating only its own fields', () => {
  const step1Done: IntakeState = { ...emptyIntake, firstName: 'محمد', familyName: 'أحمد', phone: '01001234567', dob: { day: '12', month: '5', year: '1995' } };
  const allDone: IntakeState = { ...step1Done, ecName: 'سارة أحمد', ecPhone: '01007654321', blood: 'O+', height: '175', weight: '70' };

  it('step 1 passes with the basics done, even while step 2 is still empty', () => {
    expect(validateIntakeStep(step1Done, 1)).toEqual({});
    expect(Object.keys(validateIntakeStep(step1Done, 2)).sort()).toEqual(['ecName', 'ecPhone']);
  });

  it('step 1 blocks on its own missing answers and says nothing about step 2', () => {
    expect(Object.keys(validateIntakeStep(emptyIntake, 1)).sort()).toEqual(['dob', 'familyName', 'firstName', 'phone']);
  });

  it('step 2 passes once the emergency contact is in; the optional fields may stay empty', () => {
    expect(validateIntakeStep(allDone, 2)).toEqual({});
    expect(validateIntakeStep({ ...allDone, blood: '', height: '', weight: '' }, 2)).toEqual({});
    expect(Object.keys(validateIntakeStep({ ...allDone, height: '999' }, 2))).toEqual(['height']);
  });

  it('every intake field belongs to exactly one step, so a server error can send the person back to it', () => {
    expect(intakeStepOf('firstName')).toBe(1);
    expect(intakeStepOf('familyName')).toBe(1);
    expect(intakeStepOf('phone')).toBe(1);
    expect(intakeStepOf('dob')).toBe(1);
    expect(intakeStepOf('ecName')).toBe(2);
    expect(intakeStepOf('ecPhone')).toBe(2);
    expect(intakeStepOf('blood')).toBe(2);
    expect(intakeStepOf('height')).toBe(2);
    expect(intakeStepOf('weight')).toBe(2);
  });

  it('the step wording exists in both languages, with its slots kept', () => {
    for (const key of ['registerFinishBtn', 'backStep', 'step2Welcome'] as const) {
      expect(hasArabic(AR[key]), key).toBe(true);
      expect(hasArabic(EN[key]), key).toBe(false);
    }
    expect(AR.stepOf).toContain('{step}');
    expect(AR.stepOf).toContain('{total}');
    expect(EN.stepOf).toContain('{step}');
    expect(EN.stepOf).toContain('{total}');
  });
});
