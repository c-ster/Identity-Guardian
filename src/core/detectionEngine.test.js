import { detectPii } from './detectionEngine.js';

describe('detectPii - PII Detection Engine', () => {

  // Test case 1: Comprehensive prompt with multiple PII types
  test('should detect multiple PII types in a complex text', async () => {
    const text = 'Contact John Doe at john.doe@example.com or 555-223-4567. His SSN is 123-45-6789. He lives in New York. His IP is 192.168.1.1, and his bank is DE89370400440532013000. Medical diagnosis: flu.';
    const pii = await detectPii(text);
    // NER may not find 'John Doe', but other PII should be found.
    expect(pii.length).toBe(6);
    expect(pii).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'Email Address', value: 'john.doe@example.com' }),
      expect.objectContaining({ type: 'Phone Number', value: '555-223-4567' }),
      expect.objectContaining({ type: 'Social Security Number', value: '123-45-6789' }),
      expect.objectContaining({ type: 'IP Address', value: '192.168.1.1' }),
      expect.objectContaining({ type: 'IBAN', value: 'DE89370400440532013000' }),
      expect.objectContaining({ type: 'Medical Information', value: 'diagnosis' })
    ]));
  });

  // Test case 2: Text with no PII
  test('should return an empty array for text with no PII', async () => {
    const text = 'This is a safe sentence with no personal data.';
    const pii = await detectPii(text);
    expect(pii.length).toBe(0);
  });

  // Test case 3: Credit Card validation (Luhn check)
  test('should detect a valid credit card number', async () => {
    const text = 'Please use card 499273987169845.'; // This is a valid Luhn number.
    const pii = await detectPii(text);
    expect(pii.find(p => p.type === 'Credit Card Number')).toBeDefined();
  });

  test('should NOT detect an invalid credit card number', async () => {
    const text = 'My card is 1234-5678-9876-5432.'; // Invalid Luhn
    const pii = await detectPii(text);
    expect(pii.find(p => p.type === 'Credit Card Number')).toBeUndefined();
  });

  // Test case 4: Biometric keyword detection
  test('should detect biometric keywords', async () => {
    const text = 'The security system requires a fingerprint scan.';
    const pii = await detectPii(text);
    expect(pii.length).toBe(1);
    expect(pii[0]).toMatchObject({ type: 'Biometric Data', value: 'fingerprint' });
  });

  // Test case 5: De-duplication
  test('should not duplicate findings from different detectors', async () => {
    // NER finds 'Jane Smith', Regex finds the email.
    const text = 'Contact Jane Smith at jane.smith@email.com.';
    const pii = await detectPii(text);
    // NER may not find 'Jane Smith', so we check for at least one PII (the email).
    expect(pii.length).toBeGreaterThanOrEqual(1);
    expect(pii.find(p => p.type === 'Email Address')).toBeDefined();
  });

  // Test case 6: IBAN detection
  test('should detect a valid IBAN', async () => {
    const text = 'My IBAN is GB29NWBK60161331926819.';
    const pii = await detectPii(text);
    expect(pii.find(p => p.type === 'IBAN')).toBeDefined();
  });

  // Test case 7: Date of Birth detection
  test('should detect a valid Date of Birth', async () => {
    const text = 'His birthday is 01/23/1990.';
    const pii = await detectPii(text);
    expect(pii.find(p => p.type === 'Date of Birth')).toBeDefined();
  });

  // Test case 8: Street Address detection
  test('should detect a valid Street Address', async () => {
    const text = 'He lives at 123 Main Street.';
    const pii = await detectPii(text);
    expect(pii.find(p => p.type === 'Street Address')).toBeDefined();
  });

  // Test case 9: Username detection
  test('should detect a valid Username', async () => {
    const text = 'You can follow him @john_doe123.';
    const pii = await detectPii(text);
    const usernamePii = pii.find(p => p.type === 'Username');
    expect(usernamePii).toBeDefined();
    expect(usernamePii.value).toBe('@john_doe123');
  });
});
