import type { RouteObject } from 'react-router';
import { RegisterPage } from './register-page';
import { SignInPlaceholder } from './sign-in-placeholder';
import { VerifyPhonePage } from './verify-phone-page';

export const authRoutes: RouteObject[] = [
  { path: 'sign-in', element: <SignInPlaceholder /> },
  { path: 'register', element: <RegisterPage /> },
  { path: 'register/verify', element: <VerifyPhonePage /> },
];
