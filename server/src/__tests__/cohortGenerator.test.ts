import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BAY_AREA_PRIORS } from '../data/bayAreaPriors.js';
import { generateCalibratedCohort } from '../data/cohortGenerator.js';

describe('Calibrated Bay Area Cohort Generator', () => {
  it('generates balanced personas across Oakland, San Jose, and San Francisco when city=all', () => {
    const cohort = generateCalibratedCohort({ count: 9, city: 'all' }, 42);
    assert.equal(cohort.length, 9);
    const counts = { Oakland: 0, 'San Jose': 0, 'San Francisco': 0 };
    for (const p of cohort) {
      counts[p.city] += 1;
      assert.equal(p.isFlagship, false);
      assert.ok(BAY_AREA_PRIORS[p.city].highRiskCorridors.includes(p.crashContext.corridor));
      assert.ok(p.crashContext.legalFlags.length >= 1);
    }
    assert.equal(counts.Oakland, 3);
    assert.equal(counts['San Jose'], 3);
    assert.equal(counts['San Francisco'], 3);
  });

  it('respects explicit city, language, segment, and rideshare focus constraints', () => {
    const cohort = generateCalibratedCohort(
      {
        count: 5,
        city: 'San Jose',
        language: 'vi',
        hiringSegment: 'skeptical',
        focusTopic: 'Uber Lyft rideshare',
      },
      101
    );
    assert.equal(cohort.length, 5);
    for (const p of cohort) {
      assert.equal(p.city, 'San Jose');
      assert.equal(p.primaryLanguage, 'vi');
      assert.equal(p.psychometrics.hiringSegment, 'skeptical');
      assert.ok(
        p.crashContext.legalFlags.some((f) => f.includes('SB 371')),
        `Expected SB 371 rideshare flag, got: ${p.crashContext.legalFlags.join(', ')}`
      );
    }
  });
});
