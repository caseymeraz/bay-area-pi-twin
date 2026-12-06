import { Router } from 'express';
import type { GenerateCohortRequest, PersonaProfile } from '../../../shared/types.js';
import { BAY_AREA_PRIOR_LIST } from '../data/bayAreaPriors.js';
import { CA_PI_LEGAL_RULES } from '../data/caLegalContext.js';
import { generateCalibratedCohort } from '../data/cohortGenerator.js';
import { FOCUS_GROUP_PRESETS, SURVEY_TEMPLATES } from '../data/templates.js';
import {
  deletePersona,
  getPersonaById,
  listPersonas,
  savePersonas,
} from '../db/repositories.js';

export const personasRouter = Router();

personasRouter.get('/priors', (_req, res) => {
  res.json({
    cities: BAY_AREA_PRIOR_LIST,
    legalRules: CA_PI_LEGAL_RULES,
    focusGroupPresets: FOCUS_GROUP_PRESETS,
    surveyTemplates: SURVEY_TEMPLATES,
  });
});

personasRouter.get('/personas', (req, res) => {
  const personas = listPersonas({
    city: typeof req.query.city === 'string' ? req.query.city : undefined,
    hiringSegment: typeof req.query.hiringSegment === 'string' ? req.query.hiringSegment : undefined,
    accidentStage: typeof req.query.accidentStage === 'string' ? req.query.accidentStage : undefined,
    language: typeof req.query.language === 'string' ? req.query.language : undefined,
    healthInsurance:
      typeof req.query.healthInsurance === 'string' ? req.query.healthInsurance : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
  });
  res.json({ personas, total: personas.length });
});

personasRouter.get('/personas/:id', (req, res) => {
  const persona = getPersonaById(req.params.id);
  if (!persona) {
    res.status(404).json({ error: 'Persona not found' });
    return;
  }
  res.json({ persona });
});

personasRouter.post('/personas', (req, res) => {
  const persona = req.body as PersonaProfile;
  if (!persona?.id || !persona?.name || !persona?.city) {
    res.status(400).json({ error: 'Persona must include id, name, and city' });
    return;
  }
  savePersonas([persona]);
  res.status(201).json({ persona });
});

personasRouter.post('/personas/generate', (req, res) => {
  const body = (req.body ?? {}) as GenerateCohortRequest;
  const generated = generateCalibratedCohort({
    count: Math.max(1, Math.min(30, Number(body.count) || 6)),
    city: body.city ?? 'all',
    hiringSegment: body.hiringSegment ?? 'all',
    accidentStage: body.accidentStage ?? 'all',
    language: body.language ?? 'all',
    focusTopic: body.focusTopic,
  });
  savePersonas(generated);
  res.status(201).json({ generated, count: generated.length });
});

personasRouter.delete('/personas/:id', (req, res) => {
  const existing = getPersonaById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Persona not found' });
    return;
  }
  if (existing.isFlagship) {
    res.status(400).json({ error: 'Flagship Bay Area calibration personas cannot be deleted.' });
    return;
  }
  deletePersona(req.params.id);
  res.json({ deleted: true, id: req.params.id });
});
