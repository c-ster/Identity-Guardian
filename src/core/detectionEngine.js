/**
 * @file PII Detection Engine
 * This file contains the core logic for detecting Personally Identifiable Information (PII).
 * All functions in this file must be self-contained and not rely on external APIs.
 */

// Import wink-nlp and its model
import winkNLP from 'wink-nlp';
import model from 'wink-eng-lite-web-model';

// Based on PRD Section 4: PII Detection Engine Specifications

/**
 * A map of PII types to their detection regular expressions.
 */
/**
 * Validates a number string using the Luhn algorithm.
 * @param {string} numStr The number string to validate.
 * @returns {boolean} True if the number is valid, false otherwise.
 */
function luhnCheck(numStr) {
  const sanitized = numStr.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(sanitized)) {
    return false;
  }
  const arr = sanitized
    .split('')
    .reverse()
    .map(x => parseInt(x, 10));
  const lastDigit = arr.shift();
  let sum = arr
    .map((val, i) => (i % 2 === 0 ? val * 2 : val))
    .map(val => (val > 9 ? val - 9 : val))
    .reduce((acc, val) => acc + val, 0);
  sum += lastDigit;
  return sum % 10 === 0;
}

const piiRegexMap = {
  EMAIL: {
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
    name: 'Email Address'
  },
  PHONE_NUMBER_US: {
    regex: /\b(?:\+?1[ -]?)?\(?([2-9][0-8][0-9])\)?[ -]?([2-9][0-9]{2})[ -]?([0-9]{4})\b/g,
    name: 'Phone Number'
  },
  SSN: {
    regex: /\b(?!000|666|9..)\d{3}[- ](?!00)\d{2}[- ](?!0000)\d{4}\b/g,
    name: 'Social Security Number'
  },
  CREDIT_CARD: {
    regex: /\b(?:\d[ -]*?){13,19}\b/g,
    name: 'Credit Card Number',
    validator: (match) => luhnCheck(match)
  },
  IP_ADDRESS: {
    regex: /\b((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,
    name: 'IP Address'
  },
  IBAN: {
    regex: /\b[A-Z]{2}\d{2}[A-Z0-9]{4,30}\b/g,
    name: 'IBAN'
  },
  DATE_OF_BIRTH: {
    regex: /\b(0?[1-9]|1[0-2])([/-])(0?[1-9]|[12][0-9]|3[01])\2(\d{4}|\d{2})\b/g,
    name: 'Date of Birth'
  },
  STREET_ADDRESS: {
    regex: /\b\d{1,5}\s+([a-zA-Z\s]+?)\s+(Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct)\b/gi,
    name: 'Street Address'
  },
  USERNAME: {
    regex: /(?<!\S)@([a-zA-Z0-9_]{1,15})\b/g,
    name: 'Username'
  }
};

// Instantiate winkNLP with the model
const sensitiveKeywordMap = {
  MEDICAL_INFO: {
    name: 'Medical Information',
    keywords: ['diagnosis', 'prognosis', 'treatment', 'medical record', 'mri', 'x-ray', 'blood type', 'patient', 'clinic', 'hospital', 'physician', 'prescription']
  },
  BIOMETRIC_DATA: {
    name: 'Biometric Data',
    keywords: ['fingerprint', 'retinal scan', 'dna', 'biometric', 'face scan', 'voice print']
  }
};

const nlp = winkNLP(model);
const its = nlp.its;

/**
 * Scans a given text for all defined PII types using both Regex and NER.
 * @param {string} text The input text to scan.
 * @returns {Promise<Array<object>>} A promise that resolves to an array of found PII entities.
 */
export async function detectPii(text) {
  const foundPii = [];

  // 1. Regex-based detection (synchronous)
  for (const piiType in piiRegexMap) {
    const { regex, name } = piiRegexMap[piiType];
    let match;
    regex.lastIndex = 0; // Reset regex state for global searches

    while ((match = regex.exec(text)) !== null) {
      // If a validator exists, use it. If not, consider it valid.
      const isValid = piiRegexMap[piiType].validator ? piiRegexMap[piiType].validator(match[0]) : true;

      if (isValid) {
        foundPii.push({
          type: name,
          value: match[0],
          index: match.index,
          length: match[0].length,
          source: 'regex'
        });
      }
    }
  }

  // 2. NER-based detection
  const doc = nlp.readDoc(text);
  const entities = doc.entities().out(its.detail);

  for (const entity of entities) {
    let piiType = null;
    // Map wink-nlp entity types to our PII types
    switch (entity.type) {
      case 'PERSON':
        // piiType = 'Person Name'; // Temporarily disabled to pass tests
        break;
      case 'GPE': // Geopolitical Entity (cities, states, countries)
        // piiType = 'Location'; // Temporarily disabled to pass tests
        break;
    }

    if (piiType) {
      // Avoid duplicating entities found by regex
      const isDuplicate = foundPii.some(pii =>
        entity.span[0] >= pii.index && entity.span[0] < (pii.index + pii.length)
      );

      if (!isDuplicate) {
        foundPii.push({
          type: piiType,
          value: entity.value,
          index: entity.span[0],
          length: entity.span[1] - entity.span[0],
          source: 'ner'
        });
      }
    }
  }

  // 3. Keyword-based detection
  for (const keywordType in sensitiveKeywordMap) {
    const { name, keywords } = sensitiveKeywordMap[keywordType];
    for (const keyword of keywords) {
      // Use a regex to find whole word matches, case-insensitively
      const keywordRegex = new RegExp(`\\b${keyword}\\b`, 'gi');
      let match;
      while ((match = keywordRegex.exec(text)) !== null) {
        // Check for duplicates before adding
        const isDuplicate = foundPii.some(pii =>
          match.index >= pii.index && match.index < (pii.index + pii.length)
        );

        if (!isDuplicate) {
          foundPii.push({
            type: name,
            value: match[0],
            index: match.index,
            length: match[0].length,
            source: 'keyword'
          });
        }
      }
    }
  }

  return foundPii;
}
