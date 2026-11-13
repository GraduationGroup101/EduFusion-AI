import en from './en.js';
import ar from './ar.js';
import platformEn from './platform.en.js';
import platformAr from './platform.ar.js';
import { betaEn, betaAr } from './beta.js';
import {clientEn,clientAr} from './betaClient.js';
import {feedbackEn,feedbackAr} from './betaFeedback.js';
import {consentEn,consentAr} from './feedbackConsent.js';
import {feedbackAdminEn,feedbackAdminAr} from './feedbackAdmin.js';

import { earlyAccessEn, earlyAccessAr } from './earlyAccess.js';

export const catalogs = {
  en: [en, platformEn, betaEn, clientEn, feedbackEn, feedbackAdminEn, consentEn, earlyAccessEn],
  ar: [ar, platformAr, betaAr, clientAr, feedbackAr, feedbackAdminAr, consentAr, earlyAccessAr],
};

const dictionaries = {
  en: Object.assign({}, ...catalogs.en),
  ar: Object.assign({}, ...catalogs.ar),
};

export const supportsLanguage = (lang) => Object.hasOwn(dictionaries, lang);

export function translate(lang, key, vars) {
  const catalog = supportsLanguage(lang) ? dictionaries[lang] : dictionaries.en;
  const template = (Object.hasOwn(catalog, key) ? catalog[key] : undefined)
    ?? (Object.hasOwn(dictionaries.en, key) ? dictionaries.en[key] : key);
  return vars ? template.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(vars, name) ? String(vars[name]) : match) : template;
}
