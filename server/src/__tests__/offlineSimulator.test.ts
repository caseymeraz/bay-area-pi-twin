import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SEED_PERSONAS } from '../data/seedPersonas.js';
import { FOCUS_GROUP_PRESETS, SURVEY_TEMPLATES } from '../data/templates.js';
import {
  simulateRoleplayTurn,
  simulateScorecard,
  simulateSurveyAnswers,
  simulateVariantEvaluation,
} from '../llm/offlineSimulator.js';

describe('Calibrated Offline Psychometric Simulator', () => {
  it('scores transparent local Bay Area counsel significantly higher than hype billboard copy for skeptical personas', () => {
    const preset = FOCUS_GROUP_PRESETS[0]; // Billboard vs Local Counsel
    const skepticalTwins = SEED_PERSONAS.filter((p) => p.psychometrics.hiringSegment === 'skeptical');
    assert.ok(skepticalTwins.length >= 3);

    let totalTrustA = 0;
    let totalTrustB = 0;
    for (const twin of skepticalTwins) {
      const evalA = simulateVariantEvaluation(twin, preset.variantA, preset.assetType);
      const evalB = simulateVariantEvaluation(twin, preset.variantB!, preset.assetType);
      totalTrustA += evalA.trustScore;
      totalTrustB += evalB.trustScore;
      assert.ok(
        evalB.trustScore > evalA.trustScore + 15,
        `Expected Variant B to dramatically beat Variant A for ${twin.name} (${evalB.trustScore} vs ${evalA.trustScore})`
      );
    }
    assert.ok(totalTrustB > totalTrustA);
  });

  it('lifts conversion for multilingual personas when bilingual & privacy assurances are included', () => {
    const preset = FOCUS_GROUP_PRESETS[1]; // Generic English vs Bilingual Privacy-First
    const carlos = SEED_PERSONAS.find((p) => p.id === 'oak-carlos-mendoza')!;
    const evalA = simulateVariantEvaluation(carlos, preset.variantA, preset.assetType, true);
    const evalB = simulateVariantEvaluation(carlos, preset.variantB!, preset.assetType, true);

    assert.ok(evalB.conversionLikelihood > evalA.conversionLikelihood + 10);
    assert.ok(evalB.nativeLanguageQuote && evalB.nativeLanguageQuote.length > 20);
  });

  it('adjusts roleplay trust score positively for empathetic CA legal clarity and negatively for pushy sales tactics', () => {
    const darius = SEED_PERSONAS.find((p) => p.id === 'oak-darius-washington')!;

    const goodTurn = simulateRoleplayTurn(
      darius,
      'intake_screening',
      'english',
      55,
      'I am really sorry about your crash on the MacArthur Maze. Under 2026 California SB 371, Uber UM coverage dropped to $60,000, so we check policy stacking and take 0% fee on your vehicle property damage—and our pre-litigation contingency fee is a transparent 33.3% with $0 upfront.',
      0
    );
    assert.ok(goodTurn.trustDelta >= 8, `Expected strong positive delta, got ${goodTurn.trustDelta}`);
    assert.ok(goodTurn.addressedConcerns.length >= 2);

    const badTurn = simulateRoleplayTurn(
      darius,
      'intake_screening',
      'english',
      55,
      'Do not worry about fees right now, we win guaranteed millions! Sign right now on DocuSign immediately or act now or lose everything.',
      0
    );
    assert.ok(badTurn.trustDelta < 0, `Expected negative delta for pushy message, got ${badTurn.trustDelta}`);

    const card = simulateScorecard(
      darius,
      85,
      ['Sorry about your injury. Under SB 371 Uber UM is $60k, 33.3% transparent fee, 0% on property damage.'],
      goodTurn.addressedConcerns,
      []
    );
    assert.equal(card.outcome, 'Signed Retainer');
    assert.ok(card.overallScore >= 70);
  });

  it('generates consistent calibrated survey answers across all question types', () => {
    const template = SURVEY_TEMPLATES[0];
    const claire = SEED_PERSONAS.find((p) => p.id === 'sf-claire-kessler')!;
    const answers = simulateSurveyAnswers(claire, template.questions);
    assert.equal(answers.length, template.questions.length);
    const likertQ = answers.find((a) => a.questionId === 'q2')!;
    assert.equal(likertQ.likertValue, 1, 'Claire (98 billboard skepticism) should rate billboard trust as 1');
  });
});
