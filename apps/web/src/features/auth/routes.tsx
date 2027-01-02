import type { RouteObject } from 'react-router';
import { ForgotPasswordPage } from './forgot-password-page';
import { GuestOnly } from './guards';
import { OnboardingPage } from './onboarding-page';
import { RegisterPage } from './register-page';
import { SignInPage } from './sign-in-page';
import { VerifyPhonePage } from './verify-phone-page';

export const authRoutes: RouteObject[] = [
  {
    element: <GuestOnly />,
    children: [
      { path: 'sign-in', element: <SignInPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
    ],
  },
  { path: 'register', element: <RegisterPage /> },
  { path: 'register/verify', element: <VerifyPhonePage /> },
  { path: 'onboarding', element: <OnboardingPage /> },
];
