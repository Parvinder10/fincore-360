import { test, expect } from '../helpers/fixtures.js';

test.describe('Advanced Testing — AI Financial Summary Validation Oracle', () => {
  test.beforeEach(async ({ apiClient }) => {
    await apiClient.login('admin@fincore360.com', 'Admin@123456');
  });

  test('AI-001: Authoritative AI executive summary passes validation oracle with zero hallucinations', async ({
    apiClient,
  }) => {
    // Generate standard authoritative summary
    const { response, body } = await apiClient.getAiSummary(false);
    expect(response.status()).toBe(200);
    expect(body.hallucinationSimulated).toBe(false);
    expect(body.summaryText).toContain('Executive Financial Brief');

    // Run independent validation oracle against authoritative DB values
    const { response: valRes, body: valBody } = await apiClient.validateAiSummary(body.claimedData);
    expect(valRes.status()).toBe(200);

    expect(valBody.validationResult).toBe('PASSED');
    expect(valBody.isValid).toBe(true);
    expect(valBody.anomaliesCount).toBe(0);
  });

  test('AI-002: Validation oracle catches hallucinated disbursed capital and balance claims', async ({
    apiClient,
  }) => {
    // Simulate an AI response with hallucinated financial figures
    const { response, body } = await apiClient.getAiSummary(true);
    expect(response.status()).toBe(200);
    expect(body.hallucinationSimulated).toBe(true);

    // Run independent verification oracle
    const { response: valRes, body: valBody } = await apiClient.validateAiSummary(body.claimedData);
    expect(valRes.status()).toBe(200);

    // Oracle must reject the narrative as hallucinated
    expect(valBody.validationResult).toBe('FAILED_HALLUCINATION_DETECTED');
    expect(valBody.isValid).toBe(false);
    expect(valBody.anomaliesCount).toBeGreaterThan(0);

    // Assert specific detected anomalies
    const anomalyTexts = valBody.anomalies.join(' ');
    expect(anomalyTexts).toContain('Hallucinated totalDisbursed');
    expect(anomalyTexts).toContain('Hallucinated totalOutstanding');
    console.log(`[AI Oracle Catch] Anomalies flagged: ${valBody.anomalies.join(' | ')}`);
  });
});
