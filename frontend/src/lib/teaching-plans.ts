import { teachingDataset } from '../static-data/teaching-plans.ts';
import { validateTeachingDataset } from '../domain/academic/teaching-plan.rules.ts';
export const teachingPlans = validateTeachingDataset(teachingDataset);
