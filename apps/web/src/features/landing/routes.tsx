import type { RouteObject } from 'react-router';
import { HowItWorksPage, LandingPage } from './landing-page';

export const landingRoutes: RouteObject[] = [
  { index: true, element: <LandingPage /> },
  { path: 'how-it-works', element: <HowItWorksPage /> },
];
