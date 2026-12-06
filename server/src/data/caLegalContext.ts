import type { LegalContextRule } from '../../../shared/types.js';

export const CA_PI_LEGAL_RULES: LegalContextRule[] = [
  {
    id: 'sb-1107',
    code: 'CA SB 1107 (Veh. Code § 16056)',
    title: '30/60/15 Minimum Auto Liability Limits',
    effectiveDate: 'Jan 1, 2025',
    summary:
      'California raised minimum auto bodily injury liability from 15/30/5 to $30,000 per person, $60,000 per accident, and $15,000 property damage.',
    victimImpact:
      'A single Level I Trauma ER visit at Highland, ZSFG, or Valley Medical often exceeds $30,000, making UM/UIM policy stacking and identifying commercial/third-party policies critical.',
  },
  {
    id: 'sb-371',
    code: 'CA SB 371 (PUC § 5433)',
    title: '2026 Rideshare (Uber / Lyft) UM/UIM Coverage Reduction',
    effectiveDate: 'Jan 1, 2026',
    summary:
      'Cut mandatory TNC uninsured/underinsured motorist (UM/UIM) coverage from $1,000,000 down to $60,000 per individual / $300,000 per accident. The $1M liability policy still applies when the rideshare driver is at fault.',
    victimImpact:
      'Bay Area Uber/Lyft passengers and drivers hit by uninsured or minimum-policy third-party drivers face a drastic recovery cap unless personal UM/UIM or alternate liability paths are uncovered.',
  },
  {
    id: 'prop-213',
    code: 'Proposition 213 (Cal. Civ. Code § 3333.4)',
    title: 'Uninsured Driver Non-Economic Damages Bar',
    effectiveDate: 'In Force',
    summary:
      'An uninsured driver injured on a California roadway generally cannot recover pain-and-suffering (non-economic) damages—only economic damages (medical bills, lost wages)—even if 0% at fault, unless the at-fault driver was convicted of DUI.',
    victimImpact:
      'Creates acute panic and attorney-rejection anxiety among lower-income East Oakland and East San Jose drivers whose policies lapsed.',
  },
  {
    id: 'gov-claim-6mo',
    code: 'Cal. Gov. Code § 911.2',
    title: '6-Month Government Tort Claim Deadline',
    effectiveDate: 'In Force',
    summary:
      'Claims involving public transit (SFMTA Muni, AC Transit, VTA), municipal vehicles, or dangerous Caltrans/city roadways require an administrative claim within 6 months instead of the standard 2-year statute (CCP § 335.1).',
    victimImpact:
      'Victims injured in bus or city-vehicle collisions often wait too long thinking they have two years.',
  },
  {
    id: 'medical-liens',
    code: 'CA Civ. Code § 3040 / ERISA / HMO Subrogation',
    title: 'Kaiser Permanente, Medi-Cal & Letter of Protection (LOP) Liens',
    effectiveDate: 'In Force',
    summary:
      'Kaiser Permanente (via Rawlings/Equian) and Medi-Cal assert reimbursement liens against injury settlements; uninsured victims rely on LOP chiropractors/orthopedists who bill against settlement proceeds.',
    victimImpact:
      'Bay Area victims heavily fear that after the 33.3% attorney fee and Kaiser/hospital liens, they will walk away with almost nothing.',
  },
  {
    id: 'evid-351-2',
    code: 'Cal. Evidence Code § 351.2',
    title: 'Immigration Status Inadmissible in Personal Injury Claims',
    effectiveDate: 'In Force',
    summary:
      'In California civil personal injury actions, evidence of a person’s immigration status is inadmissible and discovery into status is prohibited.',
    victimImpact:
      'Undocumented or mixed-status Bay Area families frequently delay calling an attorney out of fear of exposure; plain-language reassurance dramatically unlocks trust.',
  },
  {
    id: 'contingency-fees',
    code: 'CA Rules of Prof. Conduct Rule 1.5',
    title: 'Standard 33.3% Pre-Litigation / 40% Litigation Contingency Fee',
    effectiveDate: 'In Force',
    summary:
      'Most California PI firms charge zero upfront fees and take 33.3% if settled pre-suit or 40% if a lawsuit is filed, plus advanced case costs reimbursed from the recovery.',
    victimImpact:
      'Skeptical SF/SJ/Oakland professionals scrutinize hidden case costs and whether an attorney nets them more money after fees than negotiating alone.',
  },
];

export function formatLegalContextSummary(): string {
  return CA_PI_LEGAL_RULES.map(
    (r) => `- ${r.code} (${r.title}): ${r.summary} Victim angle: ${r.victimImpact}`
  ).join('\n');
}
